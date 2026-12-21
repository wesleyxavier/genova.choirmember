import { useEffect, useRef, useState } from "react";
import type { UserRole } from "@/domain/constants/choir.constants";
import type { Choir, Notice, Presentation, Song } from "@/domain/entities/choir";
import { listNews, type NewsKind, type NewsState } from "@/domain/services/song-news.service";
import { fetchStorageUsage } from "@/presentation/lib/api-client";
import { readNewsState, registerHomeVisit } from "@/presentation/lib/song-news.client";
import { useCatalog } from "./use-catalog";

export interface HomeData {
  choir: Choir;
  presentations: Presentation[];
  songs: Song[];
  activeNotice: Notice | null;
  /** Conductor only. null while it loads or when the usage could not be read. */
  storageBytes: number | null;
  /** Chorister only. */
  news: Array<{ song: Song; kind: NewsKind }>;
}

export type HomeState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; data: HomeData };

const HOME_REQUEST = {
  choir: true,
  presentations: true,
  songs: true,
  notices: true,
  optional: ["notices"],
} as const;

export function useHomeData(role: UserRole, roleVerified: boolean) {
  // Until the session is checked, a conductor still looks like a chorister.
  const { state: catalog, reload } = useCatalog(HOME_REQUEST, roleVerified);
  const [storageBytes, setStorageBytes] = useState<number | null>(null);
  const [newsState, setNewsState] = useState<NewsState | null>(null);
  const registeredFor = useRef<Song[] | null>(null);

  useEffect(() => {
    if (!roleVerified || role !== "conductor") return;
    let active = true;
    void fetchStorageUsage()
      .then((bytes) => {
        if (active) setStorageBytes(bytes);
      })
      .catch(() => {
        if (active) setStorageBytes(null);
      });
    return () => {
      active = false;
    };
  }, [role, roleVerified]);

  const songs =
    catalog.status === "ready"
      ? catalog.data.songs.filter((s) => !s.deleteAt && (role === "conductor" || s.published))
      : null;
  const source = catalog.status === "ready" ? catalog.source : null;

  // The visit counts once per network answer (Q14). The cache answer only reads the saved news.
  useEffect(() => {
    if (role !== "chorister" || !songs || !source) return;
    if (source === "network") {
      if (registeredFor.current === songs) return;
      registeredFor.current = songs;
      setNewsState(registerHomeVisit(songs));
    } else if (!newsState) {
      setNewsState(readNewsState());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, source, catalog.status === "ready" ? catalog.data : null]);

  let state: HomeState;
  if (catalog.status !== "ready" || !songs) {
    state = catalog.status === "error" ? { status: "error" } : { status: "loading" };
  } else {
    const { choir, presentations, notices } = catalog.data;
    state = {
      status: "ready",
      data: {
        choir,
        presentations,
        songs,
        activeNotice: notices.find((n) => n.active) ?? null,
        storageBytes: role === "conductor" ? storageBytes : null,
        news: role === "chorister" && newsState ? listNews(newsState, songs) : [],
      },
    };
  }
  return { state, reload };
}
