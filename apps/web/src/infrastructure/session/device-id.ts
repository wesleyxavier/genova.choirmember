import { DEVICE_ID_STORAGE_KEY } from "@/domain/constants/session.constants";

const UUID_V4_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuidV4(value: unknown): value is string {
  return typeof value === "string" && UUID_V4_PATTERN.test(value);
}

export function generateUuidV4(): string {
  const cryptoApi = globalThis.crypto;
  if (typeof cryptoApi?.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }
  const bytes = new Uint8Array(16);
  cryptoApi.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

type DeviceIdStorage = Pick<Storage, "getItem" | "setItem">;

/**
 * Returns the id of this device (a UUID v4). It is created once and kept in the browser
 * storage, so the browser and the installed PWA each have their own id.
 */
export function getOrCreateDeviceId(
  storage: DeviceIdStorage | null = typeof window !== "undefined" ? window.localStorage : null,
  generate: () => string = generateUuidV4
): string {
  try {
    const stored = storage?.getItem(DEVICE_ID_STORAGE_KEY);
    if (isUuidV4(stored)) return stored;
  } catch {
    // Storage blocked: fall through and use an id for this page load only.
  }
  const created = generate();
  try {
    storage?.setItem(DEVICE_ID_STORAGE_KEY, created);
  } catch {
    // Storage blocked or full: the id lasts until the page reloads.
  }
  return created;
}
