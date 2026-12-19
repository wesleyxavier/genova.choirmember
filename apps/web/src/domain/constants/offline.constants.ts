/** Cache Storage bucket with whole song files. Written by the page, read by the service worker. */
export const SONG_FILES_CACHE = "choir-song-files";

export const SONG_FILE_PATH_PATTERN = /^\/api\/files\/[^/]+$/;

/**
 * Cache Storage buckets that earlier versions created for pages and RSC payloads.
 * The service worker deletes them when it activates.
 */
export const LEGACY_PAGE_CACHES = ["choir-pages", "choir-pages-rsc"] as const;
