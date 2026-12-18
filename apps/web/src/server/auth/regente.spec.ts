import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sealData } from "iron-session";
import {
  buildRegenteSessionOptions,
  checkRateLimit,
  getClientIp,
  MAX_PIN_ATTEMPTS,
  PIN_BLOCK_DURATION_MS,
  PIN_RATE_LIMIT_KEY,
  type RateLimitEntry,
  type RateLimitStore,
  recordFailedAttempt,
  REGENTE_SESSION_COOKIE_NAME,
  requireConductorSession,
  requireSession,
  resetInMemoryRateLimitStore,
  resetRateLimit,
  setRateLimitStore,
  verifyRegenteCredentials,
  verifyRegentePin,
} from "./regente";

const TEST_SECRET = "test-session-secret-with-at-least-32-characters";

describe("regente auth helper", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.REGENTE_PIN = "123456";
    process.env.SESSION_SECRET = TEST_SECRET;
    resetInMemoryRateLimitStore();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  describe("verifyRegentePin", () => {
    it("rejects and logs error when REGENTE_PIN is missing or empty", () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      delete process.env.REGENTE_PIN;
      expect(verifyRegentePin("123456")).toEqual({
        ok: false,
        reason: "misconfigured",
      });

      process.env.REGENTE_PIN = "   ";
      expect(verifyRegentePin("")).toEqual({
        ok: false,
        reason: "misconfigured",
      });

      expect(errorSpy).toHaveBeenCalledTimes(2);
    });

    it("rejects empty submitted PIN", () => {
      expect(verifyRegentePin("")).toEqual({ ok: false, reason: "empty" });
      expect(verifyRegentePin(null)).toEqual({ ok: false, reason: "empty" });
    });

    it("validates standard PIN and 40-char hex PIN using timing-safe comparison", () => {
      expect(verifyRegentePin("123456")).toEqual({ ok: true });
      expect(verifyRegentePin("wrong")).toEqual({ ok: false, reason: "invalid" });

      const hex40 = "a1b2c3d4e5f60718293a4b5c6d7e8f9012345678";
      expect(hex40).toHaveLength(40);
      process.env.REGENTE_PIN = hex40;

      expect(verifyRegentePin(hex40)).toEqual({ ok: true });
      expect(verifyRegentePin("b1b2c3d4e5f60718293a4b5c6d7e8f9012345678")).toEqual({
        ok: false,
        reason: "invalid",
      });
    });
  });

  describe("rate limit", () => {
    it("blocks IP after 5 consecutive wrong attempts for 1 minute and unblocks after expiry", async () => {
      const t0 = 1_000_000;
      for (let i = 1; i < MAX_PIN_ATTEMPTS; i++) {
        const status = await recordFailedAttempt("1.2.3.4", t0 + i);
        expect(status.blocked).toBe(false);
        expect(status.remainingAttempts).toBe(MAX_PIN_ATTEMPTS - i);
      }

      const fifth = await recordFailedAttempt("1.2.3.4", t0 + 10);
      expect(fifth).toEqual({
        blocked: true,
        retryAfterSeconds: 60,
        remainingAttempts: 0,
      });

      const duringBlock = await checkRateLimit("1.2.3.4", t0 + 10 + 15_000);
      expect(duringBlock).toEqual({
        blocked: true,
        retryAfterSeconds: 45,
        remainingAttempts: 0,
      });

      // Another IP is unaffected
      const otherIp = await checkRateLimit("5.6.7.8", t0 + 10 + 15_000);
      expect(otherIp).toEqual({
        blocked: false,
        retryAfterSeconds: 0,
        remainingAttempts: MAX_PIN_ATTEMPTS,
      });

      // Unblocked after 1 minute
      const afterBlock = await checkRateLimit(
        "1.2.3.4",
        t0 + 10 + PIN_BLOCK_DURATION_MS + 1
      );
      expect(afterBlock).toEqual({
        blocked: false,
        retryAfterSeconds: 0,
        remainingAttempts: MAX_PIN_ATTEMPTS,
      });
    });

    it("resets attempts on resetRateLimit and supports pluggable RateLimitStore", async () => {
      const customMap = new Map<string, RateLimitEntry>();
      const customStore: RateLimitStore = {
        get: async (ip) => customMap.get(ip) ?? null,
        set: async (ip, entry) => {
          customMap.set(ip, entry);
        },
        delete: async (ip) => {
          customMap.delete(ip);
        },
      };
      setRateLimitStore(customStore);

      await recordFailedAttempt("10.0.0.1", 5000);
      expect(customMap.get("10.0.0.1")?.attempts).toBe(1);

      await resetRateLimit("10.0.0.1");
      expect(customMap.has("10.0.0.1")).toBe(false);
    });
  });

  describe("requireConductorSession", () => {
    it("returns 401 when cookie is missing, tampered, or sealed with another secret", async () => {
      const noCookieReq = new Request("http://localhost/api/protected");
      const resNoCookie = await requireConductorSession(noCookieReq);
      expect(resNoCookie?.status).toBe(401);

      const tamperedReq = new Request("http://localhost/api/protected", {
        headers: {
          cookie: `${REGENTE_SESSION_COOKIE_NAME}=not-a-valid-seal`,
        },
      });
      const resTampered = await requireConductorSession(tamperedReq);
      expect(resTampered?.status).toBe(401);

      const otherSeal = await sealData(
        { isConductor: true },
        { password: "another-secret-with-at-least-32-characters-long" }
      );
      const wrongSecretReq = new Request("http://localhost/api/protected", {
        headers: {
          cookie: `${REGENTE_SESSION_COOKIE_NAME}=${otherSeal}`,
        },
      });
      const resWrongSecret = await requireConductorSession(wrongSecretReq);
      expect(resWrongSecret?.status).toBe(401);
    });

    it("returns null when valid iron-session cookie is present", async () => {
      const opts = buildRegenteSessionOptions(TEST_SECRET);
      const seal = await sealData(
        { isConductor: true, authenticatedAt: Date.now() },
        { password: opts.password, ttl: opts.ttl }
      );

      const validReq = new Request("http://localhost/api/protected", {
        headers: {
          cookie: `${REGENTE_SESSION_COOKIE_NAME}=${seal}`,
        },
      });
      const res = await requireConductorSession(validReq);
      expect(res).toBeNull();
    });

    it("returns 403 when conductor session is switched to chorister mode", async () => {
      const opts = buildRegenteSessionOptions(TEST_SECRET);
      const seal = await sealData(
        {
          authenticated: true,
          role: "conductor",
          mode: "chorister",
          isConductor: false,
          authenticatedAt: Date.now(),
        },
        { password: opts.password, ttl: opts.ttl }
      );

      const req = new Request("http://localhost/api/protected", {
        headers: { cookie: `${REGENTE_SESSION_COOKIE_NAME}=${seal}` },
      });
      const sessionRes = await requireSession(req);
      expect(sessionRes.ok).toBe(true);
      const writeBlocked = await requireConductorSession(req);
      expect(writeBlocked?.status).toBe(403);
    });
  });

  describe("verifyRegenteCredentials & getClientIp", () => {
    it("verifies REGENTE_EMAIL + REGENTE_PIN and falls back to PIN_RATE_LIMIT_KEY without Fly-Client-IP", () => {
      process.env.REGENTE_EMAIL = "maestro@ipb.org.br";
      process.env.REGENTE_PIN = "654321";

      expect(verifyRegenteCredentials("MAESTRO@ipb.org.br", "654321")).toEqual({
        ok: true,
        email: "maestro@ipb.org.br",
      });
      expect(verifyRegenteCredentials("other@ipb.org.br", "654321")).toEqual({
        ok: false,
        reason: "invalid",
      });

      const withSpoof = new Request("http://localhost/api/auth/login", {
        headers: { "x-forwarded-for": "1.1.1.1", "x-real-ip": "2.2.2.2" },
      });
      expect(getClientIp(withSpoof)).toBe(PIN_RATE_LIMIT_KEY);

      const withFly = new Request("http://localhost/api/auth/login", {
        headers: { "fly-client-ip": "192.0.2.44", "x-forwarded-for": "1.1.1.1" },
      });
      expect(getClientIp(withFly)).toBe("fly:192.0.2.44");
    });
  });
});
