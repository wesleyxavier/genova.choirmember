import { apiFetch } from "../http/api-fetch";
import { detectClientMode } from "./client-mode";
import { getOrCreateDeviceId } from "./device-id";

export interface LoginCredentials {
  email: string;
  /** The secret typed in the "Senha" field. The API field keeps the name `pin`. */
  pin: string;
}

/** `POST /api/auth/login` with the client mode and the device id of this device. */
export function postLogin(
  credentials: LoginCredentials,
  fetchFn: typeof fetch = apiFetch,
  deviceId: () => string = getOrCreateDeviceId,
  clientMode: () => string = detectClientMode
): Promise<Response> {
  return fetchFn("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: credentials.email,
      pin: credentials.pin,
      client_mode: clientMode(),
      device_id: deviceId(),
    }),
  });
}
