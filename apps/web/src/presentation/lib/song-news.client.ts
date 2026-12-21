
import {
  EMPTY_NEWS_STATE,
  type NewsState,
  markOpened,
  registerVisit,
} from "@/domain/services/song-news.service";
import type { Song } from "@/domain/entities/choir";

export const SONG_NEWS_KEY = "choirmember_song_news_v1";

function read(): NewsState {
  try {
    const raw = window.localStorage.getItem(SONG_NEWS_KEY);
    if (!raw) return EMPTY_NEWS_STATE;
    const parsed = JSON.parse(raw) as Partial<NewsState>;
    return {
      lastVisit: typeof parsed.lastVisit === "string" ? parsed.lastVisit : null,
      knownSongIds: Array.isArray(parsed.knownSongIds) ? parsed.knownSongIds : [],
      pending: parsed.pending && typeof parsed.pending === "object" ? parsed.pending : {},
    };
  } catch {
    return EMPTY_NEWS_STATE;
  }
}

function write(state: NewsState): void {
  try {
    window.localStorage.setItem(SONG_NEWS_KEY, JSON.stringify(state));
  } catch {
    // Storage unavailable: badges are recalculated on the next visit.
  }
}

/** Reads the saved news state without registering a visit (used while the screen shows the cache). */
export function readNewsState(): NewsState {
  return read();
}

export function registerHomeVisit(songs: Song[]): NewsState {
  const next = registerVisit(read(), songs, new Date().toISOString());
  write(next);
  return next;
}

export function markSongOpened(songId: string): void {
  write(markOpened(read(), songId));
}
