import type { ClientMode } from "@/domain/entities/session";

export const STANDALONE_MEDIA_QUERY = "(display-mode: standalone)";

type MatchMedia = (query: string) => { matches: boolean };

/** `pwa_standalone` when the app runs installed, `web` in a browser tab. */
export function detectClientMode(
  matchMedia: MatchMedia | undefined = typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia.bind(window)
    : undefined
): ClientMode {
  try {
    return matchMedia?.(STANDALONE_MEDIA_QUERY).matches ? "pwa_standalone" : "web";
  } catch {
    return "web";
  }
}
