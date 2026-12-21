/**
 * Global counter of background revalidations in flight.
 * `RefreshBar` reads it through `useSyncExternalStore`.
 */
type Listener = () => void;

let inFlight = 0;
const listeners = new Set<Listener>();

function emit(): void {
  for (const listener of [...listeners]) listener();
}

export const refreshStatusStore = {
  begin(): void {
    inFlight += 1;
    emit();
  },

  /** An extra `end()` never makes the counter negative. */
  end(): void {
    if (inFlight === 0) return;
    inFlight -= 1;
    emit();
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  /** Number of revalidations in flight. */
  getSnapshot(): number {
    return inFlight;
  },

  reset(): void {
    inFlight = 0;
    emit();
  },
};
