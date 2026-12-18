import { getRuntimeConfig, resolveApiUrl } from "../config/runtime-config";
import {
  IDEMPOTENCY_HEADER,
  IdempotencyKeyRegistry,
  fingerprintBody,
  isCreationRequest,
  shouldKeepKey,
} from "./idempotency";

export interface ApiFetchDependencies {
  fetchFn?: typeof fetch;
  getBaseUrl?: () => string;
  registry?: IdempotencyKeyRegistry;
}

/**
 * `fetch` for the API. It adds the runtime `apiBaseUrl` to `/api/*` paths, sends cookies
 * (the browser default on the same origin, `include` when the API lives on another origin)
 * and sets an `Idempotency-Key` on the POST requests that create data.
 */
export function createApiFetch(dependencies: ApiFetchDependencies = {}): typeof fetch {
  const fetchFn = dependencies.fetchFn ?? ((...args) => globalThis.fetch(...args));
  const getBaseUrl = dependencies.getBaseUrl ?? (() => getRuntimeConfig().apiBaseUrl);
  const registry = dependencies.registry ?? new IdempotencyKeyRegistry();

  return async (input, init) => {
    if (typeof input !== "string") {
      return fetchFn(input, init);
    }

    const baseUrl = getBaseUrl();
    const method = (init?.method ?? "GET").toUpperCase();
    let nextInit: RequestInit | undefined = init;
    if (baseUrl && init?.credentials === undefined) {
      nextInit = { ...init, credentials: "include" };
    }

    let fingerprint: string | null = null;
    if (isCreationRequest(method, input)) {
      fingerprint = `${method} ${input} ${fingerprintBody(init?.body)}`;
      const headers = new Headers(init?.headers);
      if (!headers.has(IDEMPOTENCY_HEADER)) {
        headers.set(IDEMPOTENCY_HEADER, registry.acquire(fingerprint));
      }
      nextInit = { ...nextInit, headers };
    }

    const url = resolveApiUrl(input, baseUrl);
    const response = nextInit === undefined ? await fetchFn(url) : await fetchFn(url, nextInit);
    if (fingerprint !== null && !shouldKeepKey(response.status)) {
      registry.release(fingerprint);
    }
    return response;
  };
}

export const apiFetch: typeof fetch = createApiFetch();
