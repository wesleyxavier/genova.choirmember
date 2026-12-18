"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthSession } from "@/client/application/hooks/use-user-role";
import type { Presentation, Song } from "@/shared/domain/entities/choir";
import {
  classifySongBadge,
  getPresentationsForSong,
  normalizeSearchText,
} from "@/shared/domain/services/song.service";
import { useI18n } from "@/client/i18n/use-i18n";
import {
  fetchPresentations,
  fetchSongs,
} from "@/client/presentation/lib/api-client";
import {
  CollectionEmptyState,
  ListErrorState,
  ListSkeleton,
  SearchEmptyState,
} from "../molecules/ListStateView";
import { RepertoireFilters } from "../molecules/RepertoireFilters";
import { SongCard } from "../molecules/SongCard";
import { SongViewerModal } from "../molecules/SongViewerModal";
import { markSongOpened } from "@/client/presentation/lib/song-news.client";
import { AppHeader } from "./AppHeader";

export function RepertoireScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const { mode: role, toggleRole, verified, authenticated } = useAuthSession();
  const [presentations, setPresentations] = useState<Presentation[]>([]);
  const [songs, setSongs] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selectedPresentationId, setSelectedPresentationId] = useState<string>("all");
  const [seenSongs, setSeenSongs] = useState<Record<string, boolean>>({});
  const [viewingSong, setViewingSong] = useState<Song | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [presRes, songsRes] = await Promise.all([
        fetchPresentations(),
        fetchSongs(),
      ]);
      const publishedPresentations = presRes.presentations.filter(
        (p) => p.published !== false && p.status !== "arquivada" && p.status !== "preparacao"
      );
      const publishedSongs = songsRes.songs.filter((s) => s.published);
      setPresentations(publishedPresentations);
      setSongs(publishedSongs);
      const requestedId = new URLSearchParams(window.location.search).get("musica");
      const requested = publishedSongs.find((s) => s.id === requestedId);
      if (requested) {
        markSongOpened(requested.id);
        setViewingSong(requested);
      }
    } catch {
      setError(t.states.errorDescription);
    } finally {
      setLoading(false);
    }
  }, [t.states.errorDescription]);

  useEffect(() => {
    if (!verified) return;
    if (!authenticated && navigator.onLine) {
      router.replace("/entrar?next=%2Frepertorio");
      return;
    }
    void loadData();
  }, [verified, authenticated, router, loadData]);

  const filteredSongs = useMemo(() => {
    const q = normalizeSearchText(search);
    return songs.filter((song) => {
      if (selectedPresentationId !== "all") {
        const pres = presentations.find((p) => p.id === selectedPresentationId);
        const inRefs = pres?.songs?.some((r) => r.songId === song.id);
        if (!inRefs && song.presentationId !== selectedPresentationId) {
          return false;
        }
      }
      if (q && !normalizeSearchText(song.title).includes(q)) return false;
      return true;
    });
  }, [songs, presentations, selectedPresentationId, search]);

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-12">
      <AppHeader
        active="repertoire"
        title={t.repertoire.title}
        role={role}
        onToggleRole={toggleRole}
      />

      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 flex flex-col gap-5">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.01em] text-[#111827] leading-tight">
            {t.repertoire.title}
          </h1>
        </div>

        <RepertoireFilters
          search={search}
          onSearchChange={setSearch}
          presentations={presentations}
          selectedPresentationId={selectedPresentationId}
          onSelectPresentation={setSelectedPresentationId}
        />

        {loading && <ListSkeleton count={4} />}

        {!loading && error && (
          <ListErrorState message={error} onRetry={() => void loadData()} />
        )}

        {!loading && !error && songs.length === 0 && (
          <CollectionEmptyState
            title={t.repertoire.emptyTitle}
            description={t.home.waitForNewSongs}
          />
        )}

        {!loading && !error && songs.length > 0 && filteredSongs.length === 0 && (
          <SearchEmptyState
            onClear={() => {
              setSearch("");
              setSelectedPresentationId("all");
            }}
          />
        )}

        {!loading && !error && filteredSongs.length > 0 && (() => {
          const activeSongs = filteredSongs.filter((s) => s.status !== "disponivel");
          const librarySongs = filteredSongs.filter((s) => s.status === "disponivel");
          const renderCard = (song: Song, idx: number) => {
            const badge =
              idx === 0 && !seenSongs[song.id]
                ? classifySongBadge(
                    song.createdAt,
                    song.updatedAt,
                    null,
                    Boolean(seenSongs[song.id])
                  )
                : null;
            return (
              <SongCard
                key={song.id}
                song={song}
                presentationName={
                  getPresentationsForSong(song, presentations)
                    .map((p) => p.name)
                    .join(", ") || undefined
                }
                badge={badge}
                onClick={() => {
                  setSeenSongs((prev) => ({ ...prev, [song.id]: true }));
                  markSongOpened(song.id);
                  setViewingSong(song);
                }}
              />
            );
          };

          return (
            <div className="space-y-6">
              {activeSongs.length > 0 && (
                <section className="bg-white border border-[#E5E7E6] rounded-[16px] p-4 sm:p-5 space-y-3">
                  <h2 className="text-xs font-bold uppercase tracking-wide text-[#5F6672]">
                    {t.repertoire.activeNowSection}
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3" data-testid="repertoire-list">
                    {activeSongs.map(renderCard)}
                  </div>
                </section>
              )}

              {librarySongs.length > 0 && (
                <section
                  data-testid="all-songs-section"
                  className="bg-white border border-[#E5E7E6] rounded-[16px] p-4 sm:p-5 space-y-3"
                >
                  <h2 className="text-xs font-bold uppercase tracking-wide text-[#5F6672]">
                    {t.repertoire.allSongsSection}
                  </h2>
                  <div
                    className="grid grid-cols-1 md:grid-cols-2 gap-3"
                    data-testid={activeSongs.length === 0 ? "repertoire-list" : undefined}
                  >
                    {librarySongs.map(renderCard)}
                  </div>
                </section>
              )}
            </div>
          );
        })()}
      </main>

      <SongViewerModal song={viewingSong} role={role} onClose={() => setViewingSong(null)} />
    </div>
  );
}
