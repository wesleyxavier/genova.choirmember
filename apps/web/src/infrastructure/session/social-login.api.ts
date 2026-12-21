import { apiFetch } from "../http/api-fetch";
import { detectClientMode } from "./client-mode";
import { getOrCreateDeviceId } from "./device-id";

export interface SocialLoginPayload {
  jwt: string;
}

/** `POST /api/auth/social` with the client mode and device id of this device. */
export function postSocialLogin(
  payload: SocialLoginPayload,
  fetchFn: typeof fetch = apiFetch,
  deviceId: () => string = getOrCreateDeviceId,
  clientMode: () => string = detectClientMode
): Promise<Response> {
  return fetchFn("/api/auth/social", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jwt: payload.jwt,
      client_mode: clientMode(),
      device_id: deviceId(),
    }),
  });
}
