/**
 * Idempotency keys for requests that create data.
 *
 * One logical creation gets one key. If the request fails (network error, 5xx or 409),
 * the next send of the same creation reuses the key, so the server never creates twice.
 * After the server answers, the key is released and a new creation gets a new key.
 */
export const IDEMPOTENCY_HEADER = "Idempotency-Key";

const CREATION_PATH_PATTERN = /^\/api\/(?:songs|presentations|notices|import)(?:[/?]|$)/;

export function isCreationRequest(method: string, path: string): boolean {
  return method.toUpperCase() === "POST" && CREATION_PATH_PATTERN.test(path);
}

export function createIdempotencyKey(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

/** True when the server answer means "send the same creation again with the same key". */
export function shouldKeepKey(status: number): boolean {
  return status === 409 || status >= 500;
}

export class IdempotencyKeyRegistry {
  private readonly keys = new Map<string, string>();

  constructor(private readonly generate: () => string = createIdempotencyKey) {}

  acquire(fingerprint: string): string {
    let key = this.keys.get(fingerprint);
    if (!key) {
      key = this.generate();
      this.keys.set(fingerprint, key);
    }
    return key;
  }

  release(fingerprint: string): void {
    this.keys.delete(fingerprint);
  }
}

/** Describes a request body so that a repeat of the same creation is recognized. */
export function fingerprintBody(body: BodyInit | null | undefined): string {
  if (body === null || body === undefined) return "";
  if (typeof body === "string") return body;
  if (typeof FormData !== "undefined" && body instanceof FormData) {
    const parts: string[] = [];
    body.forEach((value, name) => {
      if (typeof value === "string") {
        parts.push(`${name}=${value}`);
      } else {
        parts.push(`${name}=file:${value.name}:${value.size}:${value.type}`);
      }
    });
    return parts.join("&");
  }
  if (typeof Blob !== "undefined" && body instanceof Blob) return `blob:${body.size}:${body.type}`;
  return String(body);
}
