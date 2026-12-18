import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, RuntimeCaching, SerwistGlobalConfig } from "serwist";
import { NetworkFirst, Serwist } from "serwist";
import {
  CHORISTER_PAGES_CACHE,
  CHORISTER_PAGE_PATH_PATTERN,
  CHORISTER_RSC_CACHE,
  SONG_FILES_CACHE,
  SONG_FILE_PATH_PATTERN,
} from "../shared/domain/constants/offline.constants";
import { parseByteRange } from "../shared/domain/services/http-range.service";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: WorkerGlobalScope;

async function respondFromSavedFile(saved: Response, rangeHeader: string | null): Promise<Response> {
  if (!rangeHeader) return saved;

  const blob = await saved.blob();
  const range = parseByteRange(rangeHeader, blob.size);
  const headers = new Headers(saved.headers);
  if (range === null) return new Response(blob, { status: 200, headers });
  if (range === "unsatisfiable") {
    headers.set("Content-Range", `bytes */${blob.size}`);
    headers.set("Content-Length", "0");
    return new Response(null, { status: 416, headers });
  }
  headers.set("Content-Range", `bytes ${range.start}-${range.end}/${blob.size}`);
  headers.set("Content-Length", String(range.end - range.start + 1));
  return new Response(blob.slice(range.start, range.end + 1), { status: 206, headers });
}

const choirCaching: RuntimeCaching[] = [
  {
    // Song files: from the browser when saved, from the network otherwise. The service
    // worker never writes here, so a partial 206 cannot be kept as the whole file.
    matcher: ({ sameOrigin, url, request }) =>
      sameOrigin && request.method === "GET" && SONG_FILE_PATH_PATTERN.test(url.pathname),
    handler: async ({ request, url }) => {
      const cache = await caches.open(SONG_FILES_CACHE);
      const saved = await cache.match(url.pathname, { ignoreVary: true });
      return saved ? respondFromSavedFile(saved, request.headers.get("range")) : fetch(request);
    },
  },
  {
    // Client-side navigations. Without an answer Next falls back to a full page load.
    matcher: ({ sameOrigin, url, request }) =>
      sameOrigin &&
      request.method === "GET" &&
      request.headers.get("RSC") === "1" &&
      CHORISTER_PAGE_PATH_PATTERN.test(url.pathname),
    handler: async ({ request, url }) => {
      try {
        return await fetch(request);
      } catch (error) {
        const cache = await caches.open(CHORISTER_RSC_CACHE);
        const saved = await cache.match(url.pathname, { ignoreVary: true });
        if (saved) return saved;
        throw error;
      }
    },
  },
  {
    matcher: ({ sameOrigin, url, request }) =>
      sameOrigin &&
      request.mode === "navigate" &&
      CHORISTER_PAGE_PATH_PATTERN.test(url.pathname),
    handler: new NetworkFirst({
      cacheName: CHORISTER_PAGES_CACHE,
      networkTimeoutSeconds: 10,
      matchOptions: { ignoreSearch: true, ignoreVary: true },
    }),
  },
];

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [...choirCaching, ...defaultCache],
});

serwist.addEventListeners();
