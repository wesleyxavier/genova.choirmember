import type { SnapshotView } from "@/domain/entities/swr-result";
import { readSessionSnapshot } from "./session-snapshot.storage";

/**
 * The view the API serves to this session. Same rule as `conductor_view` on the API:
 * the conductor view needs a conductor account in conductor mode. Anything else is the chorister view.
 * It reads the session snapshot that the app writes on every login, logout and mode change.
 */
export function getCurrentView(): SnapshotView {
  const session = readSessionSnapshot();
  return session?.role === "conductor" && session.mode === "conductor" ? "conductor" : "chorister";
}
