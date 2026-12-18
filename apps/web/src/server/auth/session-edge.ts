import { getIronSession, type SessionOptions, webCookies } from "iron-session";

export const REGENTE_SESSION_COOKIE_NAME = "choirmember_regente_session";
export const REGENTE_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export type SessionAccountRole = "conductor" | "chorister";
export type SessionViewMode = "conductor" | "chorister";

export interface RegenteSessionData {
  isConductor?: boolean;
  role?: SessionAccountRole;
  mode?: SessionViewMode;
  email?: string;
  authenticatedAt?: number;
}

export interface AuthSessionState {
  authenticated: boolean;
  role: SessionAccountRole | null;
  mode: SessionViewMode | null;
  email?: string;
}

const DEV_FALLBACK_SESSION_SECRET = "choirmember-local-dev-session-secret-32chars";

export function getSessionSecret(): string | null {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 32) {
    return secret;
  }
  if (process.env.NODE_ENV === "development") {
    return DEV_FALLBACK_SESSION_SECRET;
  }
  return null;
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

export function resolveSessionState(
  session: Partial<RegenteSessionData> | null | undefined
): AuthSessionState {
  if (!session) {
    return { authenticated: false, role: null, mode: null };
  }

  const role: SessionAccountRole | null =
    session.role === "conductor" || session.role === "chorister"
      ? session.role
      : session.isConductor === true
        ? "conductor"
        : null;

  if (!role) {
    return { authenticated: false, role: null, mode: null };
  }

  const mode: SessionViewMode =
    role === "chorister"
      ? "chorister"
      : session.mode === "chorister"
        ? "chorister"
        : "conductor";

  return {
    authenticated: true,
    role,
    mode,
    email: session.email,
  };
}

export async function readAuthSessionFromRequest(
  request: Request
): Promise<AuthSessionState> {
  const secret = getSessionSecret();
  if (!secret) {
    return { authenticated: false, role: null, mode: null };
  }

  try {
    const session = await getIronSession<RegenteSessionData>(
      webCookies(request, new Headers()),
      buildRegenteSessionOptions(secret)
    );
    return resolveSessionState(session);
  } catch {
    return { authenticated: false, role: null, mode: null };
  }
}

