"use client";

import { useEffect } from "react";
import { syncChoristerFiles } from "@/client/presentation/lib/offline-files.client";

/** Renders nothing: downloads the active songs in the background for choristers. */
export function ChoristerOfflineSync() {
  useEffect(() => {
    let running = false;

    const run = async () => {
      if (running || !navigator.onLine) return;
      running = true;
      try {
        const res = await fetch("/api/auth/session", { cache: "no-store" });
        const session = res.ok
          ? ((await res.json()) as { authenticated?: boolean; mode?: string })
          : null;
        if (session?.authenticated && session.mode === "chorister") {
          await syncChoristerFiles();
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
