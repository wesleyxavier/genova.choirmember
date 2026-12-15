export interface SyncProgressEvent {
  type: "SYNC_PROGRESS" | "SYNC_COMPLETE";
  completed: number;
  total: number;
  wasmAvailable: boolean;
}

export function startPresentationSyncWorker(
  urls: string[],
  onProgress?: (event: SyncProgressEvent) => void
): Worker | null {
  if (typeof window === "undefined" || typeof Worker === "undefined") {
    return null;
  }

  const worker = new Worker("/workers/presentation-sync.worker.js", { type: "module" });
  if (onProgress) {
    worker.onmessage = (event: MessageEvent<SyncProgressEvent>) => {
      onProgress(event.data);
    };
  }
  worker.postMessage({ type: "SYNC_PRESENTATION", urls });
  return worker;
}
