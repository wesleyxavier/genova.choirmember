"use client";

import {
  CHORISTER_PAGES_CACHE,
  CHORISTER_RSC_CACHE,
  SONG_FILES_CACHE,
  SONG_FILE_PATH_PATTERN,
} from "@/shared/domain/constants/offline.constants";
import type { Presentation, Song } from "@/shared/domain/entities/choir";
import { songFileUrl } from "@/client/presentation/lib/api-client";

const PARALLEL_DOWNLOADS = 2;
const inFlight = new Map<string, Promise<void>>();

function cacheAvailable(): boolean {
  return typeof window !== "undefined" && "caches" in window;
}

async function download(url: string): Promise<void> {
  const cache = await caches.open(SONG_FILES_CACHE);
  if (await cache.match(url, { ignoreVary: true })) return;
  // Explicit chorister audience asks the BFF for the chorister view while keeping session credentials.
  const response = await fetch(url, { credentials: "same-origin", cache: "no-store" });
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

async function cacheResponse(cacheName: string, path: string, headers: HeadersInit) {
  try {
    const response = await fetch(path, { headers, cache: "no-store" });
    if (response.status === 200) await (await caches.open(cacheName)).put(path, response);
  } catch {
    // Best effort.
  }
}

/** Saves both forms Next asks for: the document, and the RSC payload of client navigations. */
async function cachePages(paths: string[]): Promise<void> {
  for (const path of paths) {
    await cacheResponse(CHORISTER_PAGES_CACHE, path, { Accept: "text/html" });
    await cacheResponse(CHORISTER_RSC_CACHE, path, { RSC: "1" });
  }
}

async function getJson<T>(url: string): Promise<T | null> {
  const response = await fetch(url, { credentials: "same-origin", cache: "no-store" });
  return response.ok ? ((await response.json()) as T) : null;
}

/**
 * Makes the browser hold the files of every song that is active for choristers,
 * and drops the saved files of songs that are no longer active.
 */
export async function syncChoristerFiles(): Promise<void> {
  if (!cacheAvailable() || !navigator.onLine) return;

  const songsRes = await getJson<{ songs: Song[] }>("/api/songs?audience=chorister&onlyActive=true");
  if (!songsRes) return;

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

  // Screens and lists needed to reach the files without internet.
  const presRes = await getJson<{ presentations: Presentation[] }>("/api/presentations");
  void cachePages([
    "/",
    "/repertorio",
    "/recados",
    "/bem-vindo",
    ...(presRes?.presentations ?? []).map((p) => `/apresentacoes/${encodeURIComponent(p.id)}`),
  ]);

  const queue = [...keys];
  await Promise.all(
    Array.from({ length: PARALLEL_DOWNLOADS }, async () => {
      for (let key = queue.shift(); key !== undefined; key = queue.shift()) {
        await ensureSongFileCached(key);
      }
    })
  );
}
