import { Account, Client, OAuthProvider } from "appwrite";
import { LOGIN_CALLBACK_PATH, LOGIN_PATH, resolveSafeNextPath } from "@/domain/services/route-access.service";
import type { SocialAuthConfig } from "../config/runtime-config";

export const SOCIAL_NEXT_STORAGE_KEY = "choirmember_social_next";

export interface AppwriteAccountLike {
  createOAuth2Token(params: {
    provider: OAuthProvider;
    success?: string;
    failure?: string;
  }): void | string;
  createSession(params: { tokenId: string; secret: string }): Promise<unknown>;
  createJWT(params?: { duration?: number }): Promise<{ jwt: string }>;
  deleteSession(params: { sessionId: string }): Promise<unknown>;
}

export type AppwriteAccountFactory = (config: SocialAuthConfig) => AppwriteAccountLike;

function defaultAccountFactory(config: SocialAuthConfig): AppwriteAccountLike {
  if (!config.enabled || !config.endpoint || !config.projectId) {
    throw new Error("Social authentication is not configured.");
  }
  const client = new Client().setEndpoint(config.endpoint).setProject(config.projectId);
  return new Account(client);
}

/** Persists a validated local redirect path before leaving the app for OAuth. */
export function storeSocialNextPath(nextPath: string | null | undefined): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SOCIAL_NEXT_STORAGE_KEY, resolveSafeNextPath(nextPath));
  } catch {
    // Storage may be unavailable in strict private browsing modes.
  }
}

/** Reads and removes the stored OAuth return path, falling back to `/`. */
export function consumeStoredNextPath(): string {
  if (typeof window === "undefined") return "/";
  try {
    const raw = window.sessionStorage.getItem(SOCIAL_NEXT_STORAGE_KEY);
    window.sessionStorage.removeItem(SOCIAL_NEXT_STORAGE_KEY);
    return resolveSafeNextPath(raw);
  } catch {
    return "/";
  }
}

/**
 * Starts the Google OAuth2 token flow via Appwrite.
 * Uses `createOAuth2Token` (not `createOAuth2Session`) so Safari ITP and iOS standalone PWAs work.
 */
export function startGoogleOAuth(
  config: SocialAuthConfig,
  nextPath?: string | null,
  accountFactory: AppwriteAccountFactory = defaultAccountFactory,
  origin: string = typeof window !== "undefined" ? window.location.origin : ""
): void {
  if (!config.enabled || !config.endpoint || !config.projectId) {
    throw new Error("Social authentication is not configured.");
  }
  storeSocialNextPath(nextPath);
  const account = accountFactory(config);
  const result = account.createOAuth2Token({
    provider: OAuthProvider.Google,
    success: `${origin}${LOGIN_CALLBACK_PATH}`,
    failure: `${origin}${LOGIN_PATH}?socialError=oauth`,
  });
  if (typeof result === "string" && result.length > 0 && typeof window !== "undefined") {
    window.location.assign(result);
  }
}

/** Exchanges the callback `tokenId`/`userId` + `secret` for a short-lived Appwrite JWT. */
export async function completeGoogleOAuth(
  config: SocialAuthConfig,
  tokenId: string,
  secret: string,
  accountFactory: AppwriteAccountFactory = defaultAccountFactory
): Promise<string> {
  const account = accountFactory(config);
  await account.createSession({ tokenId, secret });
  const token = await account.createJWT();
  if (!token?.jwt) {
    throw new Error("Failed to obtain social JWT.");
  }
  return token.jwt;
}

/** Best-effort cleanup of the temporary Appwrite session after exchanging the JWT. */
export async function cleanupAppwriteSession(
  config: SocialAuthConfig,
  accountFactory: AppwriteAccountFactory = defaultAccountFactory
): Promise<void> {
  if (!config.enabled || !config.endpoint || !config.projectId) return;
  try {
    const account = accountFactory(config);
    await account.deleteSession({ sessionId: "current" });
  } catch {
    // Cleanup is best-effort and must not block the primary login result.
  }
}
