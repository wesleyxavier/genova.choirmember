import { resolveSafeNextPath } from "@/domain/services/route-access.service";
import { detectClientMode } from "../session/client-mode";
import { getOrCreateDeviceId } from "../session/device-id";

export const GOOGLE_OAUTH_START_PATH = "/api/auth/google/start";

/** Builds the backend URL that initiates the Google OAuth 2.0 + PKCE flow. */
export function buildGoogleStartUrl(
  nextPath?: string | null,
  clientMode: () => string = detectClientMode,
  deviceId: () => string = getOrCreateDeviceId
): string {
  const params = new URLSearchParams({
    client_mode: clientMode(),
    device_id: deviceId(),
    next: resolveSafeNextPath(nextPath),
  });
  return `${GOOGLE_OAUTH_START_PATH}?${params.toString()}`;
}

/** Navigates the browser to the backend Google OAuth start endpoint. */
export function startGoogleOAuth(
  nextPath?: string | null,
  navigate?: (url: string) => void
): void {
  const url = buildGoogleStartUrl(nextPath);
  if (navigate) {
    navigate(url);
    return;
  }
  if (typeof window !== "undefined") {
    window.location.assign(url);
  }
}
