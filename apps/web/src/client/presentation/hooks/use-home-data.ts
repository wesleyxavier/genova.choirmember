"use client";

import { useCallback, useEffect, useState } from "react";
import type { UserRole } from "@/shared/domain/constants/choir.constants";
import type { Choir, Notice, Presentation, Song } from "@/shared/domain/entities/choir";
import { listNews, type NewsKind } from "@/shared/domain/services/song-news.service";
import {
  fetchChoir,
  fetchNotices,
  fetchPresentations,
  fetchSongs,
  fetchStorageUsage,
} from "@/client/presentation/lib/api-client";
import { registerHomeVisit } from "@/client/presentation/lib/song-news.client";

export interface HomeData {
  choir: Choir;
  presentations: Presentation[];
  songs: Song[];
  activeNotice: Notice | null;
  /** Conductor only. null when the usage could not be read. */
  storageBytes: number | null;
  /** Chorister only. */
  news: Array<{ song: Song; kind: NewsKind }>;
}

export type HomeState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; data: HomeData };

export function useHomeData(role: UserRole, roleVerified: boolean) {
  const [state, setState] = useState<HomeState>({ status: "loading" });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    // Until the session is checked, a conductor still looks like a chorister.
    if (!roleVerified) return;
    let active = true;

    async function load() {
      try {
        const [choirRes, presRes, songsRes, noticesRes, storageBytes] = await Promise.all([
          fetchChoir(),
          fetchPresentations(),
          fetchSongs(),
          fetchNotices().catch(() => ({ notices: [] as Notice[] })),
          role === "conductor" ? fetchStorageUsage() : Promise.resolve(null),
        ]);
        if (!active) return;
        const songs = songsRes.songs.filter(
          (s) => !s.deleteAt && (role === "conductor" || s.published)
        );
        setState({
          status: "ready",
          data: {
            choir: choirRes.choir,
            presentations: presRes.presentations,
            songs,
            activeNotice: noticesRes.notices.find((n) => n.active) ?? null,
            storageBytes,
            news: role === "chorister" ? listNews(registerHomeVisit(songs), songs) : [],
          },
        });
      } catch {
        if (active) setState({ status: "error" });
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [role, roleVerified, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { state, reload };
}
