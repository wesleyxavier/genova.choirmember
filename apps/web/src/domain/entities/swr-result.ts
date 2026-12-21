/** Which snapshots a session may read: the API answers differently for each view. */
export type SnapshotView = "conductor" | "chorister";

export type SwrSource = "cache" | "network";

export interface SwrResult<T> {
  data: T;
  source: SwrSource;
  /**
   * `source: "network"` only. `false` means the network answer equals the cache:
   * `data` is then the cached value (same reference), so the screen does not change.
   */
  changed: boolean;
}

/** Cache first, then the network. Ends after the network answer, or at once when the cache is fresh. */
export type SwrStream<T> = AsyncGenerator<SwrResult<T>, void, undefined>;
