/** A snapshot older than this is revalidated on the network. */
export const SNAPSHOT_TTL_MS = 30_000;

/** True when the snapshot is older than the TTL. A snapshot of exactly 30 s is still fresh. */
export function isSnapshotStale(savedAt: number, now: number): boolean {
  return now - savedAt > SNAPSHOT_TTL_MS;
}
