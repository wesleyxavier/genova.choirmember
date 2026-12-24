/**
 * Tells the UI that a network answer arrived for a screen that was showing the cache.
 * `UpdatedAlert` listens to it. The store holds no data, only a counter and a listener list.
 */
type Listener = () => void;

let count = 0;
const listeners = new Set<Listener>();

export const screenUpdatedStore = {
  notify(): void {
    count += 1;
    for (const listener of [...listeners]) listener();
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  /** Number of notifications so far. */
  getSnapshot(): number {
    return count;
  },

  reset(): void {
    count = 0;
  },
};
