/** Cache Storage bucket with whole song files. Written by the page, read by the service worker. */
export const SONG_FILES_CACHE = "choir-song-files";
/** Cache Storage bucket with the HTML of the chorister screens. */
export const CHORISTER_PAGES_CACHE = "choir-pages";

/** Cache Storage bucket with the RSC payloads Next needs to navigate between those screens. */
export const CHORISTER_RSC_CACHE = "choir-pages-rsc";

export const SONG_FILE_PATH_PATTERN = /^\/api\/files\/[^/]+$/;
/** Every screen linked from the chorister UI: a link Next cannot prefetch makes it reload the page. */
export const CHORISTER_PAGE_PATH_PATTERN =
  /^\/(?:repertorio|recados|bem-vindo|apresentacoes\/[^/]+)?$/;
