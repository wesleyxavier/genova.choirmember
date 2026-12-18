import type { SessionAccountRole, SessionSnapshot, SessionViewMode } from "@/domain/entities/session";
import { apiFetch } from "../http/api-fetch";

export type SessionFetchResult =
  | { status: "authenticated"; snapshot: SessionSnapshot; expiresAt: number | null }
  | { status: "unauthenticated" }
  | { status: "network-error" };

/** The API sends `expiresAt` as epoch milliseconds or as an ISO date. Both become milliseconds. */
export function parseExpiresAt(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

interface SessionPayload {
  authenticated?: boolean;
  role?: SessionAccountRole | null;
  mode?: SessionViewMode | null;
  expiresAt?: unknown;
}

/** Asks the API for the current session: `GET /api/auth/session`. */
export async function fetchSession(fetchFn: typeof fetch = apiFetch): Promise<SessionFetchResult> {
  let response: Response;
  try {
    response = await fetchFn("/api/auth/session", { cache: "no-store" });
  } catch {
    return { status: "network-error" };
  }

  if (response.status === 401) return { status: "unauthenticated" };
  if (!response.ok) return { status: "network-error" };

  const data = (await response.json().catch(() => null)) as SessionPayload | null;
  if (!data?.authenticated) return { status: "unauthenticated" };

  return {
    status: "authenticated",
    snapshot: {
      authenticated: true,
      role: data.role ?? "conductor",
      mode: data.mode ?? "conductor",
    },
    expiresAt: parseExpiresAt(data.expiresAt),
  };
}

/** `POST /api/auth/logout`. The API answers 204 and accepts repeated calls. */
export async function postLogout(fetchFn: typeof fetch = apiFetch): Promise<void> {
  const response = await fetchFn("/api/auth/logout", { method: "POST" });
  if (!response.ok && response.status !== 401) {
    throw new Error(`Logout failed (HTTP ${response.status})`);
  }
}
