import type { Choir, Notice, Presentation, Song } from "./choir";

/**
 * A confirmed write, described in the terms of the cache.
 * `*-patch` changes carry only the fields the conductor sent: the data the conductor already has.
 * `*-upsert` changes carry a whole entity. They are used only when the data does not exist on the
 * device before the write: a new item (id and defaults come from the API), the trash date
 * (calculated by the API) and the file records (storage key and size come from the API).
 */
export type CatalogChange =
  | { kind: "song-upsert"; song: Song }
  | { kind: "song-patch"; id: string; patch: Partial<Song> }
  | { kind: "song-restore"; id: string }
  | { kind: "songs-remove"; ids: string[] }
  | { kind: "presentation-upsert"; presentation: Presentation }
  | { kind: "presentation-patch"; id: string; patch: Partial<Presentation> }
  | { kind: "presentation-remove"; id: string }
  | { kind: "notice-upsert"; notice: Notice }
  | { kind: "notice-patch"; id: string; patch: Partial<Notice> }
  | { kind: "notice-remove"; id: string }
  | { kind: "choir-patch"; patch: Partial<Choir> };

/** Which snapshot resource a change touches. */
export type CatalogResource = "songs" | "presentations" | "notices" | "choir";

export function resourceOfChange(change: CatalogChange): CatalogResource {
  switch (change.kind) {
    case "song-upsert":
    case "song-patch":
    case "song-restore":
    case "songs-remove":
      return "songs";
    case "presentation-upsert":
    case "presentation-patch":
    case "presentation-remove":
      return "presentations";
    case "notice-upsert":
    case "notice-patch":
    case "notice-remove":
      return "notices";
    case "choir-patch":
      return "choir";
  }
}
