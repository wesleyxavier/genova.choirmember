import type { SnapshotView, SwrStream } from "@/domain/entities/swr-result";
import { readSwr } from "@/infrastructure/cache/swr-reader";
import { raiseUnauthorized } from "@/infrastructure/http/unauthorized";
import { buildSnapshotKey } from "./snapshot-store";

export interface HttpCatalogDeps {
  fetchFn?: typeof fetch;
  /** The view of the session right now. The API answers differently for each one. */
  getView: () => SnapshotView;
  now?: () => number;
}

type QueryValue = string | number | boolean | undefined;

/** Builds `?a=1&b=2` from the params that are set. Booleans are sent only when `true`. */
export function toQueryString(params: Record<string, QueryValue>): string {
  const query = new URLSearchParams();
  for (const name of Object.keys(params).sort()) {
    const value = params[name];
    if (value === undefined || value === false) continue;
    query.set(name, String(value));
  }
  const text = query.toString();
  return text ? `?${text}` : "";
}

/** The view that decides the snapshot key: `audience=chorister` forces the chorister view. */
export function resolveView(deps: HttpCatalogDeps, audience?: "chorister"): SnapshotView {
  return audience === "chorister" ? "chorister" : deps.getView();
}

/** Returns the parser of an envelope such as `{ "songs": [...] }`. */
export function arrayEnvelope<T>(field: string): (body: unknown) => T[] {
  return (body) => {
    const value = (body as Record<string, unknown> | null)?.[field];
    if (!Array.isArray(value)) throw new Error(`Invalid response: "${field}" must be a list`);
    return value as T[];
  };
}

/** Returns the parser of an envelope such as `{ "choir": {...} }`. */
export function objectEnvelope<T>(field: string): (body: unknown) => T {
  return (body) => {
    const value = (body as Record<string, unknown> | null)?.[field];
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      throw new Error(`Invalid response: "${field}" must be an object`);
    }
    return value as T;
  };
}

/** Reads one `GET` with the stale-while-revalidate cache. */
export function readCatalog<T>(
  deps: HttpCatalogDeps,
  view: SnapshotView,
  resource: string,
  params: Record<string, QueryValue>,
  url: string,
  parse: (body: unknown) => T
): SwrStream<T> {
  const fetchFn = deps.fetchFn ?? ((input, init) => globalThis.fetch(input, init));
  const snapshotParams: Record<string, string | number | boolean | undefined> = {};
  for (const name of Object.keys(params)) {
    // `false` and `undefined` mean the same thing to the API, so they share one snapshot key.
    if (params[name] !== false) snapshotParams[name] = params[name];
  }
  return readSwr(
    buildSnapshotKey(view, resource, snapshotParams),
    (init) => fetchFn(url + toQueryString(params), init),
    { parse, now: deps.now }
  );
}

/** Sends a `POST`, `PATCH` or `DELETE` and returns the JSON body. 401 opens the login dialog. */
export async function sendJson<T>(
  deps: HttpCatalogDeps,
  url: string,
  method: "POST" | "PATCH" | "DELETE",
  body?: unknown
): Promise<T> {
  const fetchFn = deps.fetchFn ?? ((input, init) => globalThis.fetch(input, init));
  const response = await fetchFn(url, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (response.status === 401) throw raiseUnauthorized();
  const payload = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) throw new Error(payload.error || `HTTP ${response.status}`);
  return payload;
}
