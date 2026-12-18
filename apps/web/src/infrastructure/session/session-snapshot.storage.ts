import { SESSION_SNAPSHOT_STORAGE_KEY } from "@/domain/constants/session.constants";
import type { SessionSnapshot } from "@/domain/entities/session";

type SnapshotStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function defaultStorage(): SnapshotStorage | null {
  return typeof window !== "undefined" ? window.localStorage : null;
}

/**
 * Remembers the last session the API confirmed. The route guard uses it only when the
 * network is down, so a chorister can still open the offline screens. The API stays the
 * authority on every request.
 */
export function readSessionSnapshot(storage: SnapshotStorage | null = defaultStorage()): SessionSnapshot | null {
  try {
    const raw = storage?.getItem(SESSION_SNAPSHOT_STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<SessionSnapshot>;
    if (data.authenticated !== true) return null;
    if (data.role !== "conductor" && data.role !== "chorister") return null;
    if (data.mode !== "conductor" && data.mode !== "chorister") return null;
    return { authenticated: true, role: data.role, mode: data.mode };
  } catch {
    return null;
  }
}

export function writeSessionSnapshot(
  snapshot: SessionSnapshot,
  storage: SnapshotStorage | null = defaultStorage()
): void {
  try {
    if (snapshot.authenticated) {
      storage?.setItem(SESSION_SNAPSHOT_STORAGE_KEY, JSON.stringify(snapshot));
    } else {
      storage?.removeItem(SESSION_SNAPSHOT_STORAGE_KEY);
    }
  } catch {
    // Storage blocked or full: the guard falls back to the API answer.
  }
}
