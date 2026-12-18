import type { Song } from "../entities/choir";

export type NewsKind = "new" | "audio";

/** What this device knows about the songs a chorister has been shown. */
export interface NewsState {
  lastVisit: string | null;
  knownSongIds: string[];
  /** Badges that stay until the chorister opens the song. */
  pending: Record<string, NewsKind>;
}

export const EMPTY_NEWS_STATE: NewsState = {
  lastVisit: null,
  knownSongIds: [],
  pending: {},
};

function latestAudioAt(song: Song): string {
  return (song.files ?? [])
    .filter((f) => f.active && f.type === "audio")
    .reduce((latest, f) => (f.uploadedAt > latest ? f.uploadedAt : latest), "");
}

/** Compares the visible songs with the last visit and returns the next state. */
export function registerVisit(state: NewsState, songs: Song[], now: string): NewsState {
  // First visit of the device: there is nothing to compare against.
  if (state.lastVisit === null) {
    return { lastVisit: now, knownSongIds: songs.map((s) => s.id), pending: {} };
  }
  const known = new Set(state.knownSongIds);
  const pending: Record<string, NewsKind> = {};
  for (const song of songs) {
    const previous = state.pending[song.id];
    if (previous === "new" || !known.has(song.id)) {
      pending[song.id] = "new";
    } else if (previous === "audio" || latestAudioAt(song) > (state.lastVisit ?? "")) {
      pending[song.id] = "audio";
    }
  }
  return { lastVisit: now, knownSongIds: songs.map((s) => s.id), pending };
}

export function markOpened(state: NewsState, songId: string): NewsState {
  if (!state.pending[songId]) return state;
  const pending = { ...state.pending };
  delete pending[songId];
  return { ...state, pending };
}

export function listNews(
  state: NewsState,
  songs: Song[]
): Array<{ song: Song; kind: NewsKind }> {
  const when = (song: Song, kind: NewsKind) =>
    kind === "audio" ? latestAudioAt(song) : song.createdAt;
  return songs
    .flatMap((song) => {
      const kind = state.pending[song.id];
      return kind ? [{ song, kind }] : [];
    })
    .sort((a, b) => when(b.song, b.kind).localeCompare(when(a.song, a.kind)));
}
