import { useSyncExternalStore } from "react";
import { refreshStatusStore } from "@/infrastructure/cache/refresh-status.store";

/** Number of background revalidations in flight. The bar shows while it is above zero. */
export function useRefreshStatus(): number {
  return useSyncExternalStore(
    refreshStatusStore.subscribe,
    refreshStatusStore.getSnapshot,
    refreshStatusStore.getSnapshot
  );
}
