import type { CatalogChange } from "@/domain/entities/catalog-change";
import type { Choir, Notice, Presentation, Song } from "@/domain/entities/choir";

/** The query options that decide which songs belong to a list. */
export interface SongListScope {
  trashOnly?: boolean;
  includeTrash?: boolean;
}

/** `undefined` values never overwrite: the payload of a write has optional fields. */
function definedFields<T extends object>(patch: Partial<T>): Partial<T> {
  return Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined)) as Partial<T>;
}

function songBelongs(song: Song, scope: SongListScope): boolean {
  if (scope.trashOnly) return Boolean(song.deleteAt);
  if (scope.includeTrash) return true;
  return !song.deleteAt;
}

function upsertById<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((entry) => entry.id === item.id)
    ? list.map((entry) => (entry.id === item.id ? item : entry))
    : [...list, item];
}

function patchById<T extends { id: string }>(list: T[], id: string, patch: Partial<T>): T[] {
  if (!list.some((entry) => entry.id === id)) return list;
  return list.map((entry) => (entry.id === id ? { ...entry, ...definedFields<T>(patch) } : entry));
}

/** Applies a confirmed write to one list of songs. Returns the same list when nothing changes. */
export function applyToSongs(list: Song[], change: CatalogChange, scope: SongListScope = {}): Song[] {
  switch (change.kind) {
    case "song-upsert": {
      const exists = list.some((s) => s.id === change.song.id);
      if (!songBelongs(change.song, scope)) {
        return exists ? list.filter((s) => s.id !== change.song.id) : list;
      }
      return upsertById(list, change.song);
    }
    case "song-patch": {
      const patched = patchById(list, change.id, change.patch);
      // A patch can move the song out of this list (e.g. it was trashed).
      const stays = patched.filter((s) => s.id !== change.id || songBelongs(s, scope));
      return stays.length === patched.length ? patched : stays;
    }
    case "songs-remove": {
      const ids = new Set(change.ids);
      return list.some((s) => ids.has(s.id)) ? list.filter((s) => !ids.has(s.id)) : list;
    }
    default:
      return list;
  }
}

export function applyToPresentations(list: Presentation[], change: CatalogChange): Presentation[] {
  switch (change.kind) {
    case "presentation-upsert":
      return upsertById(list, change.presentation);
    case "presentation-patch":
      return patchById(list, change.id, change.patch);
    case "presentation-remove":
      return list.some((p) => p.id === change.id) ? list.filter((p) => p.id !== change.id) : list;
    default:
      return list;
  }
}

export function applyToNotices(list: Notice[], change: CatalogChange): Notice[] {
  switch (change.kind) {
    case "notice-upsert":
      return upsertById(list, change.notice);
    case "notice-patch":
      return patchById(list, change.id, change.patch);
    case "notice-remove":
      return list.some((n) => n.id === change.id) ? list.filter((n) => n.id !== change.id) : list;
    default:
      return list;
  }
}

export function applyToChoir(choir: Choir, change: CatalogChange): Choir {
  return change.kind === "choir-patch" ? { ...choir, ...definedFields<Choir>(change.patch) } : choir;
}

/** Turns "restore" into an upsert, using the trashed song found in a list. Returns null if not found. */
export function resolveRestore(change: CatalogChange, songs: Song[]): CatalogChange | null {
  if (change.kind !== "song-restore") return change;
  const trashed = songs.find((s) => s.id === change.id);
  if (!trashed) return null;
  const { deleteAt: _deleteAt, ...restored } = trashed;
  return { kind: "song-upsert", song: restored as Song };
}
