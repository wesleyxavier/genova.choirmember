/** Prefix of the old localStorage cache (`choirmember_v3_cache_choir`, `_songs`, ...). */
export const LEGACY_CACHE_PREFIX = "choirmember_v3_cache_";

/**
 * Removes the old localStorage cache. It runs at every start and is harmless when there is nothing to remove.
 * Only the keys with the old prefix go away. A storage error is ignored.
 */
export function removeLegacyCache(storage: Pick<Storage, "length" | "key" | "removeItem"> | null = defaultStorage()): number {
  if (!storage) return 0;
  try {
    const stale: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key?.startsWith(LEGACY_CACHE_PREFIX)) stale.push(key);
    }
    for (const key of stale) storage.removeItem(key);
    return stale.length;
  } catch {
    return 0;
  }
}

function defaultStorage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}
