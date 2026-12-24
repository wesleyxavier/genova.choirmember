import type { CatalogChange } from "@/domain/entities/catalog-change";
import { resourceOfChange } from "@/domain/entities/catalog-change";
import type { Choir, Notice, Presentation, Song } from "@/domain/entities/choir";
import {
  applyToChoir,
  applyToNotices,
  applyToPresentations,
  applyToSongs,
  resolveRestore,
} from "@/domain/services/catalog-change.service";
import { listSnapshots, parseSnapshotKey, patchSnapshotData } from "@/infrastructure/db/snapshot-store";

type Listener = (change: CatalogChange) => void;
const listeners = new Set<Listener>();

/** Mounted screens listen here to show a confirmed write at once, without a request. */
export function subscribeCatalogChanges(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Publishes a write that the API confirmed (Q20): updates the conductor snapshots on the device and tells the
 * mounted screens. No request goes out. Only the conductor view changes: the chorister snapshots
 * of this device correct themselves on the next revalidation. A failure to write the snapshots never fails the write.
 */
export async function publishCatalogChange(input: CatalogChange): Promise<void> {
  let change: CatalogChange | null = input;
  try {
    const snapshots = (await listSnapshots()).filter((s) => parseSnapshotKey(s.key)?.view === "conductor");

    if (input.kind === "song-restore") {
      const songs = snapshots
        .filter((s) => parseSnapshotKey(s.key)?.resource === "songs")
        .flatMap((s) => s.data as Song[]);
      change = resolveRestore(input, songs);
    }
    if (!change) return;
    const resolved = change;

    const resource = resourceOfChange(resolved);
    await Promise.all(
      snapshots.flatMap((snapshot) => {
        const parsed = parseSnapshotKey(snapshot.key);
        if (!parsed || parsed.resource !== resource) return [];
        // A query for the chorister audience is not a conductor list.
        if (parsed.params.audience) return [];
        return [
          patchSnapshotData<unknown>(snapshot.key, (data) => {
            switch (resource) {
              case "songs":
                return applyToSongs(data as Song[], resolved, {
                  trashOnly: parsed.params.trashOnly === "true",
                  includeTrash: parsed.params.includeTrash === "true",
                });
              case "presentations":
                return applyToPresentations(data as Presentation[], resolved);
              case "notices":
                return applyToNotices(data as Notice[], resolved);
              case "choir":
                return applyToChoir(data as Choir, resolved);
            }
          }),
        ];
      })
    );
  } catch {
    // IndexedDB unavailable: the screens still get the change below.
  }
  if (change) for (const listener of [...listeners]) listener(change);
}
