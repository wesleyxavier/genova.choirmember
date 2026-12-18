import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getIronSession } from "iron-session";
import {
  type AuthSessionState,
  buildRegenteSessionOptions,
  getSessionSecret,
  readAuthSessionFromRequest,
  REGENTE_SESSION_COOKIE_NAME,
  REGENTE_SESSION_MAX_AGE_SECONDS,
  type RegenteSessionData,
  resolveSessionState,
  type SessionAccountRole,
  type SessionViewMode,
} from "./session-edge";

export {
  buildRegenteSessionOptions,
  getSessionSecret,
  REGENTE_SESSION_COOKIE_NAME,
  REGENTE_SESSION_MAX_AGE_SECONDS,
  type AuthSessionState,
  type RegenteSessionData,
  type SessionAccountRole,
  type SessionViewMode,
};

export const MAX_PIN_ATTEMPTS = 5;
export const PIN_BLOCK_DURATION_MS = 60 * 1000; // 1 minute

export interface RateLimitEntry {
  attempts: number;
  blockedUntil: number | null;
  updatedAt: number;
}

export interface RateLimitStore {
  get(ip: string): Promise<RateLimitEntry | null>;
  set(ip: string, entry: RateLimitEntry): Promise<void>;
  delete(ip: string): Promise<void>;
}

export class InMemoryRateLimitStore implements RateLimitStore {
  private readonly store = new Map<string, RateLimitEntry>();

  async get(ip: string): Promise<RateLimitEntry | null> {
    return this.store.get(ip) ?? null;
  }

  async set(ip: string, entry: RateLimitEntry): Promise<void> {
    this.store.set(ip, entry);
  }

  async delete(ip: string): Promise<void> {
    this.store.delete(ip);
  }

  clear(): void {
    this.store.clear();
  }
}

const defaultRateLimitStore = new InMemoryRateLimitStore();
let activeRateLimitStore: RateLimitStore = defaultRateLimitStore;
let hasExplicitStore = false;
let mongoRateLimitStorePromise: Promise<RateLimitStore> | null = null;

export function getRateLimitStore(): RateLimitStore {
  return activeRateLimitStore;
}

export async function resolveRateLimitStore(): Promise<RateLimitStore> {
  if (hasExplicitStore) {
    return activeRateLimitStore;
  }

  if (process.env.MONGODB_URI?.trim()) {
    if (!mongoRateLimitStorePromise) {
      mongoRateLimitStorePromise = import(
        "@/server/infrastructure/db/mongodb-rate-limit.store"
      ).then(({ MongoRateLimitStore }) => new MongoRateLimitStore());
    }
    return mongoRateLimitStorePromise;
  }

  return activeRateLimitStore;
}

export function setRateLimitStore(store: RateLimitStore): void {
  activeRateLimitStore = store;
  hasExplicitStore = true;
}

export function resetInMemoryRateLimitStore(): void {
  defaultRateLimitStore.clear();
  activeRateLimitStore = defaultRateLimitStore;
  hasExplicitStore = true;
}

function sha256Equal(expected: string, actual: string): boolean {
  const expectedHash = createHash("sha256").update(expected, "utf8").digest();
  const actualHash = createHash("sha256").update(actual, "utf8").digest();
  return timingSafeEqual(expectedHash, actualHash);
}

export type PinVerificationResult =
  | { ok: true }
  | { ok: false; reason: "misconfigured" | "empty" | "invalid" };

export function verifyRegentePin(pin: unknown): PinVerificationResult {
  const expectedPin = process.env.REGENTE_PIN;
  if (!expectedPin || expectedPin.trim().length === 0) {
    console.error(
      "[auth/regente] REGENTE_PIN is missing or empty. Rejecting all PIN authentication attempts."
    );
    return { ok: false, reason: "misconfigured" };
  }

  if (typeof pin !== "string" || pin.length === 0) {
    return { ok: false, reason: "empty" };
  }

  if (!sha256Equal(expectedPin, pin)) {
    return { ok: false, reason: "invalid" };
  }

  return { ok: true };
}

export type CredentialsVerificationResult =
  | { ok: true; email: string }
  | { ok: false; reason: "misconfigured" | "empty" | "invalid" };

export function verifyRegenteCredentials(
  email: unknown,
  pin: unknown
): CredentialsVerificationResult {
  const expectedEmailRaw = process.env.REGENTE_EMAIL?.trim().toLowerCase();
  const expectedPin = process.env.REGENTE_PIN;

  if (!expectedEmailRaw || !expectedPin || expectedPin.trim().length === 0) {
    console.error(
      "[auth/regente] REGENTE_EMAIL or REGENTE_PIN is missing or empty. Rejecting all login attempts."
    );
    return { ok: false, reason: "misconfigured" };
  }

  if (
    typeof email !== "string" ||
    email.trim().length === 0 ||
    typeof pin !== "string" ||
    pin.length === 0
  ) {
    return { ok: false, reason: "empty" };
  }

  const normalizedEmail = email.trim().toLowerCase();
  const emailMatches = sha256Equal(expectedEmailRaw, normalizedEmail);
  const pinMatches = sha256Equal(expectedPin, pin);

  if (!emailMatches || !pinMatches) {
    return { ok: false, reason: "invalid" };
  }

  return { ok: true, email: expectedEmailRaw };
}

/**
 * Fixed server-side fallback key when Fly-Client-IP is absent.
 * Never derives from X-Forwarded-For or X-Real-IP, which clients can spoof.
 */
export const PIN_RATE_LIMIT_KEY = "regente-pin";

export function getClientIp(request?: Request): string {
  const flyClientIp = request?.headers.get("fly-client-ip")?.trim();
  if (flyClientIp) {
    return `fly:${flyClientIp}`;
  }
  return PIN_RATE_LIMIT_KEY;
}

export interface RateLimitStatus {
  blocked: boolean;
  retryAfterSeconds: number;
  remainingAttempts: number;
}

export async function checkRateLimit(
  ip: string,
  now: number = Date.now()
): Promise<RateLimitStatus> {
  const store = await resolveRateLimitStore();
  const entry = await store.get(ip);

  if (!entry) {
    return {
      blocked: false,
      retryAfterSeconds: 0,
      remainingAttempts: MAX_PIN_ATTEMPTS,
    };
  }

  if (entry.blockedUntil !== null) {
    if (entry.blockedUntil > now) {
      return {
        blocked: true,
        retryAfterSeconds: Math.max(1, Math.ceil((entry.blockedUntil - now) / 1000)),
        remainingAttempts: 0,
      };
    }

    await store.delete(ip);
    return {
      blocked: false,
      retryAfterSeconds: 0,
      remainingAttempts: MAX_PIN_ATTEMPTS,
    };
  }

  return {
    blocked: false,
    retryAfterSeconds: 0,
    remainingAttempts: Math.max(0, MAX_PIN_ATTEMPTS - entry.attempts),
  };
}

export async function recordFailedAttempt(
  ip: string,
  now: number = Date.now()
): Promise<RateLimitStatus> {
  const store = await resolveRateLimitStore();
  const existing = await store.get(ip);
  const baseAttempts =
    existing && (existing.blockedUntil === null || existing.blockedUntil > now)
      ? existing.attempts
      : 0;
  const nextAttempts = baseAttempts + 1;

  if (nextAttempts >= MAX_PIN_ATTEMPTS) {
    const blockedUntil = now + PIN_BLOCK_DURATION_MS;
    await store.set(ip, {
      attempts: nextAttempts,
      blockedUntil,
      updatedAt: now,
    });
    return {
      blocked: true,
      retryAfterSeconds: Math.ceil(PIN_BLOCK_DURATION_MS / 1000),
      remainingAttempts: 0,
    };
  }

  await store.set(ip, {
    attempts: nextAttempts,
    blockedUntil: null,
    updatedAt: now,
  });

  return {
    blocked: false,
    retryAfterSeconds: 0,
    remainingAttempts: MAX_PIN_ATTEMPTS - nextAttempts,
  };
}

export async function resetRateLimit(ip: string): Promise<void> {
  const store = await resolveRateLimitStore();
  await store.delete(ip);
}

export async function getAuthSession(
  request?: Request
): Promise<AuthSessionState> {
  if (request) {
    return readAuthSessionFromRequest(request);
  }

  const secret = getSessionSecret();
  if (!secret) {
    return { authenticated: false, role: null, mode: null };
  }

  try {
    const session = await getIronSession<RegenteSessionData>(
      await cookies(),
      buildRegenteSessionOptions(secret)
    );
    return resolveSessionState(session);
  } catch {
    return { authenticated: false, role: null, mode: null };
  }
}

export async function isSessionAuthenticated(
  request?: Request
): Promise<boolean> {
  const session = await getAuthSession(request);
  return session.authenticated;
}

export async function isConductorAuthenticated(
  request?: Request
): Promise<boolean> {
  const session = await getAuthSession(request);
  return (
    session.authenticated &&
    session.role === "conductor" &&
    session.mode === "conductor"
  );
}

export async function requireSession(
  request?: Request
): Promise<
  | { ok: true; session: AuthSessionState }
  | { ok: false; response: NextResponse }
> {
  const session = await getAuthSession(request);
  if (!session.authenticated) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  return { ok: true, session };
}

export async function requireConductorSession(
  request?: Request
): Promise<NextResponse | null> {
  const session = await getAuthSession(request);
  if (!session.authenticated) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "conductor" || session.mode !== "conductor") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return null;
}
