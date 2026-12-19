import { useEffect } from "react";
import { fetchSession } from "@/infrastructure/session/session.api";
import { syncChoristerFiles } from "@/presentation/lib/offline-files.client";

/** Renders nothing: downloads the active song files in the background for choristers. */
export function ChoristerOfflineSync() {
  useEffect(() => {
    let running = false;

    const run = async () => {
      if (running || !navigator.onLine) return;
      running = true;
      try {
        const session = await fetchSession();
        if (session.status === "authenticated" && session.snapshot.mode === "chorister") {
          const result = await syncChoristerFiles();
          if (result.quotaExceeded) {
            console.warn("Offline sync stopped: the browser storage quota is full.");
          }
        }
      } catch {
        // No connection: keep what is already saved.
      } finally {
        running = false;
      }
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") void run();
    };
    const trigger = () => void run();

    void run();
    window.addEventListener("online", trigger);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("online", trigger);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return null;
}
