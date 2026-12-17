import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  REGENTE_SESSION_COOKIE_NAME,
  resetInMemoryRateLimitStore,
} from "@/lib/auth/regente";
import { GET as getPinStatus, POST as postPin } from "./route";
import { POST as postLogout } from "../logout/route";

const TEST_SECRET = "test-session-secret-with-at-least-32-characters";

function makePinRequest(pin: unknown, ip = "203.0.113.10"): Request {
  return new Request("http://localhost/api/auth/pin", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify({ pin }),
  });
}

describe("/api/auth/pin and /api/auth/logout", () => {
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

  it("authenticates valid PIN, sets httpOnly 7-day cookie, and verifies via GET", async () => {
    const res = await postPin(makePinRequest("123456"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ authenticated: true });

    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${REGENTE_SESSION_COOKIE_NAME}=`);
    expect(setCookie.toLowerCase()).toContain("httponly");
    expect(setCookie.toLowerCase()).toContain("samesite=lax");
    expect(setCookie.toLowerCase()).toContain("max-age=604800");

    const cookiePair = setCookie.split(";")[0] ?? "";
    const statusRes = await getPinStatus(
      new Request("http://localhost/api/auth/pin", {
        headers: { cookie: cookiePair },
      })
    );
    expect(statusRes.status).toBe(200);
    expect(await statusRes.json()).toEqual({ authenticated: true });
  });

  it("returns 401 with remainingAttempts on wrong PIN and 429 after 5 wrong attempts", async () => {
    for (let i = 1; i <= 4; i++) {
      const res = await postPin(makePinRequest("000000", "198.51.100.5"));
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({
        error: "Invalid PIN",
        remainingAttempts: 5 - i,
      });
      expect(res.headers.get("set-cookie")).toBeNull();
    }

    const fifth = await postPin(makePinRequest("000000", "198.51.100.5"));
    expect(fifth.status).toBe(429);
    const fifthBody = await fifth.json();
    expect(fifthBody.retryAfterSeconds).toBe(60);

    // 6th attempt even with correct PIN is blocked for this IP
    const sixth = await postPin(makePinRequest("123456", "198.51.100.5"));
    expect(sixth.status).toBe(429);

    // Different IP can still authenticate
    const otherIp = await postPin(makePinRequest("123456", "198.51.100.99"));
    expect(otherIp.status).toBe(200);
  });

  it("resets rate limit after successful login", async () => {
    const ip = "198.51.100.77";
    await postPin(makePinRequest("wrong1", ip));
    await postPin(makePinRequest("wrong2", ip));

    const okRes = await postPin(makePinRequest("123456", ip));
    expect(okRes.status).toBe(200);

    const nextWrong = await postPin(makePinRequest("wrong3", ip));
    expect(nextWrong.status).toBe(401);
    expect(await nextWrong.json()).toEqual({
      error: "Invalid PIN",
      remainingAttempts: 4,
    });
  });

  it("returns 500 when REGENTE_PIN is missing and 400 on empty PIN", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    delete process.env.REGENTE_PIN;

    const misconfiguredRes = await postPin(makePinRequest("123456"));
    expect(misconfiguredRes.status).toBe(500);
    expect(errorSpy).toHaveBeenCalled();

    process.env.REGENTE_PIN = "123456";
    const emptyRes = await postPin(makePinRequest(""));
    expect(emptyRes.status).toBe(400);
  });

  it("clears session cookie on POST /api/auth/logout", async () => {
    const loginRes = await postPin(makePinRequest("123456"));
    const cookiePair = (loginRes.headers.get("set-cookie") ?? "").split(";")[0] ?? "";

    const logoutRes = await postLogout(
      new Request("http://localhost/api/auth/logout", {
        method: "POST",
        headers: { cookie: cookiePair },
      })
    );
    expect(logoutRes.status).toBe(200);
    expect(await logoutRes.json()).toEqual({ authenticated: false });

    const setCookie = logoutRes.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${REGENTE_SESSION_COOKIE_NAME}=`);
    expect(setCookie.toLowerCase()).toContain("max-age=0");
  });
});
