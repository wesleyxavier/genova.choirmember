import { NetworkOnly, type RuntimeCaching } from "serwist";
import { SONG_FILES_CACHE, SONG_FILE_PATH_PATTERN } from "@/domain/constants/offline.constants";
import { parseByteRange } from "@/domain/services/http-range.service";

/** Answers a `Range` request from a whole file saved in the Cache Storage. */
export async function respondFromSavedFile(
  saved: Response,
  rangeHeader: string | null
): Promise<Response> {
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

/**
 * Runtime rules of the service worker, in order:
 * 1. Song files come from the Cache Storage when saved, from the network otherwise.
 *    The worker never writes there, so a partial 206 is never kept as a whole file.
 * 2. Every other `/api/*` call goes to the network. The API is never served from a cache,
 *    so the server always checks the session and the role.
 * The shell of the app (HTML, JS, CSS, fonts, icons) comes from the precache.
 */
export const choirRuntimeCaching: RuntimeCaching[] = [
  {
    matcher: ({ sameOrigin, url, request }) =>
      sameOrigin && request.method === "GET" && SONG_FILE_PATH_PATTERN.test(url.pathname),
    handler: async ({ request, url }) => {
      const cache = await caches.open(SONG_FILES_CACHE);
      const saved = await cache.match(url.pathname, { ignoreVary: true });
      return saved ? respondFromSavedFile(saved, request.headers.get("range")) : fetch(request);
    },
  },
  {
    matcher: ({ url }) => url.pathname.startsWith("/api/"),
    method: "GET",
    handler: new NetworkOnly(),
  },
];
