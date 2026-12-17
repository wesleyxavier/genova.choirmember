import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getIronSession, type SessionOptions, webCookies } from "iron-session";

export const REGENTE_SESSION_COOKIE_NAME = "choirmember_regente_session";
export const REGENTE_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days
export const MAX_PIN_ATTEMPTS = 5;
export const PIN_BLOCK_DURATION_MS = 60 * 1000; // 1 minute

export interface RegenteSessionData {
  isConductor?: boolean;
  authenticatedAt?: number;
}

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

export function getSessionSecret(): string | null {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    return null;
  }
  return secret;
}

export function buildRegenteSessionOptions(secret: string): SessionOptions {
  return {
    cookieName: REGENTE_SESSION_COOKIE_NAME,
    password: secret,
    ttl: REGENTE_SESSION_MAX_AGE_SECONDS,
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: REGENTE_SESSION_MAX_AGE_SECONDS,
      path: "/",
    },
  };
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

  const expectedHash = createHash("sha256").update(expectedPin, "utf8").digest();
  const actualHash = createHash("sha256").update(pin, "utf8").digest();

  if (!timingSafeEqual(expectedHash, actualHash)) {
    return { ok: false, reason: "invalid" };
  }

  return { ok: true };
}

export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "unknown";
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

export async function isConductorAuthenticated(
  request?: Request
): Promise<boolean> {
  const secret = getSessionSecret();
  if (!secret) {
    return false;
  }

  const options = buildRegenteSessionOptions(secret);
  try {
    const session = request
      ? await getIronSession<RegenteSessionData>(
          webCookies(request, new Headers()),
          options
        )
      : await getIronSession<RegenteSessionData>(await cookies(), options);

    return session.isConductor === true;
  } catch {
    return false;
  }
}

export async function requireConductorSession(
  request?: Request
): Promise<NextResponse | null> {
  const authenticated = await isConductorAuthenticated(request);
  if (authenticated) {
    return null;
  }

  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}
