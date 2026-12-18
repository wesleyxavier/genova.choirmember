import { SONG_FILES_CACHE, SONG_FILE_PATH_PATTERN } from "@/domain/constants/offline.constants";
import type { Song } from "@/domain/entities/choir";
import { apiFetch } from "@/infrastructure/http/api-fetch";
import { songFileUrl } from "@/presentation/lib/api-client";

const PARALLEL_DOWNLOADS = 2;
const inFlight = new Map<string, Promise<void>>();

function cacheAvailable(): boolean {
  return typeof window !== "undefined" && "caches" in window;
}

/** Result of a sync run. `quotaExceeded` tells the screen the browser has no room left. */
export interface ChoristerSyncResult {
  quotaExceeded: boolean;
}

function isQuotaError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "QuotaExceededError";
}

async function download(url: string): Promise<void> {
  const cache = await caches.open(SONG_FILES_CACHE);
  if (await cache.match(url, { ignoreVary: true })) return;
  const response = await apiFetch(url, { cache: "no-store" });
  // Only a complete file is stored: never a 206, never an error body.
  if (response.status !== 200) return;
  await cache.put(url, response);
}

/** Saves the whole file in the browser. Concurrent calls for the same file share one download. */
export function ensureSongFileCached(storageKey: string): Promise<void> {
  if (!cacheAvailable()) return Promise.resolve();
  const url = songFileUrl(storageKey);
  let pending = inFlight.get(url);
  if (!pending) {
    pending = download(url)
      // Offline, quota exceeded or interrupted: the next sync or play tries again.
      .catch(() => undefined)
      .finally(() => inFlight.delete(url));
    inFlight.set(url, pending);
  }
  return pending;
}

async function getJson<T>(url: string): Promise<T | null> {
  const response = await apiFetch(url, { cache: "no-store" });
  return response.ok ? ((await response.json()) as T) : null;
}

/**
 * Makes the browser hold the files of every song that is active for choristers,
 * and drops the saved files of songs that are no longer active.
 * It saves files only. Pages come from the precache of the service worker.
 */
export async function syncChoristerFiles(): Promise<ChoristerSyncResult> {
  const result: ChoristerSyncResult = { quotaExceeded: false };
  if (!cacheAvailable() || !navigator.onLine) return result;

  const songsRes = await getJson<{ songs: Song[] }>("/api/songs?audience=chorister&onlyActive=true");
  if (!songsRes) return result;

  const keys = new Set(
    songsRes.songs.flatMap((song) =>
      song.files.filter((f) => f.active).map((f) => f.storageKey)
    )
  );
  const urls = new Set([...keys].map(songFileUrl));

  const cache = await caches.open(SONG_FILES_CACHE);
  for (const request of await cache.keys()) {
    const path = new URL(request.url).pathname;
    if (SONG_FILE_PATH_PATTERN.test(path) && !urls.has(path)) {
      await cache.delete(request, { ignoreVary: true });
    }
  }

  const queue = [...keys];
  await Promise.all(
    Array.from({ length: PARALLEL_DOWNLOADS }, async () => {
      for (let key = queue.shift(); key !== undefined; key = queue.shift()) {
        try {
          await ensureSongFileCachedOrThrow(key);
        } catch (error) {
          if (isQuotaError(error)) result.quotaExceeded = true;
        }
      }
    })
  );
  return result;
}

async function ensureSongFileCachedOrThrow(storageKey: string): Promise<void> {
  if (!cacheAvailable()) return;
  const url = songFileUrl(storageKey);
  try {
    await download(url);
  } catch (error) {
    if (isQuotaError(error)) throw error;
    // Offline or interrupted: the next sync tries again.
  }
}
