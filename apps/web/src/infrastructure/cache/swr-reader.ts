import type { SwrResult } from "@/domain/entities/swr-result";
import { isSnapshotStale } from "@/domain/constants/cache.constants";
import { getSnapshot, replaceSnapshot, touchSnapshot } from "@/infrastructure/db/snapshot-store";
import { raiseUnauthorized } from "@/infrastructure/http/unauthorized";
import { refreshStatusStore } from "./refresh-status.store";
import { screenUpdatedStore } from "./screen-updated.store";

export type { SwrResult, SwrSource, SwrStream } from "@/domain/entities/swr-result";

export interface ReadSwrOptions<T> {
  /** Validates and converts the parsed JSON body. Throw to reject the response. */
  parse: (body: unknown) => T;
  now?: () => number;
}

export type SwrFetcher = (init: { cache: "no-store" }) => Promise<Response>;

interface NetworkOutcome<T> {
  data: T;
  changed: boolean;
}

const inFlight = new Map<string, Promise<NetworkOutcome<unknown>>>();

/**
 * Stale-while-revalidate read.
 *
 * 1. Yields the cached snapshot (`source: "cache"`) when there is one.
 * 2. When there is no snapshot or it is older than the TTL, fetches with `cache: "no-store"`,
 *    replaces the snapshot and yields `source: "network"`.
 *
 * With a snapshot, a network failure or a 401 ends the sequence without throwing and keeps the
 * snapshot untouched. Without a snapshot the error is thrown so the screen shows its error state.
 * A 401 always opens the login dialog.
 * When the screen showed the cache and the network answers, it notifies `screenUpdatedStore`
 * (the "Tela atualizada" alert). It stays silent on the first access and on failures.
 */
export async function* readSwr<T>(
  key: string,
  fetcher: SwrFetcher,
  options: ReadSwrOptions<T>
): AsyncGenerator<SwrResult<T>, void, undefined> {
  const now = options.now ?? Date.now;

  let cached: { data: T; savedAt: number } | undefined;
  try {
    const snapshot = await getSnapshot<T>(key);
    if (snapshot) cached = { data: snapshot.data, savedAt: snapshot.savedAt };
  } catch {
    // IndexedDB unavailable or blocked: read from the network.
  }

  if (cached) {
    yield { data: cached.data, source: "cache", changed: false };
    if (!isSnapshotStale(cached.savedAt, now())) return;
  }

  refreshStatusStore.begin();
  try {
    const outcome = await revalidate<T>(key, fetcher, options.parse, cached?.data, now);
    // The screen showed the cache, so the answer replaces what the user sees (Q19: also when equal).
    if (cached) screenUpdatedStore.notify();
    yield { data: outcome.data, source: "network", changed: outcome.changed };
  } catch (err) {
    if (!cached) throw err;
    // Keeps showing the cache: the failure is not worth an error state.
  } finally {
    refreshStatusStore.end();
  }
}

function revalidate<T>(
  key: string,
  fetcher: SwrFetcher,
  parse: (body: unknown) => T,
  cachedData: T | undefined,
  now: () => number
): Promise<NetworkOutcome<T>> {
  const pending = inFlight.get(key) as Promise<NetworkOutcome<T>> | undefined;
  if (pending) return pending;

  const task = (async (): Promise<NetworkOutcome<T>> => {
    const response = await fetcher({ cache: "no-store" });
    if (response.status === 401) throw raiseUnauthorized();
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = parse(await response.json());

    const unchanged = cachedData !== undefined && sameJson(cachedData, data);
    try {
      if (unchanged) await touchSnapshot(key, now());
      else await replaceSnapshot(key, data, now());
    } catch {
      // A write failure (quota, private mode) does not block the screen.
    }
    return { data: unchanged ? (cachedData as T) : data, changed: !unchanged };
  })().finally(() => {
    inFlight.delete(key);
  });

  inFlight.set(key, task as Promise<NetworkOutcome<unknown>>);
  return task;
}

function sameJson(a: unknown, b: unknown): boolean {
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}
