"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useUserRole } from "@/application/hooks/use-user-role";
import type { Presentation, Song } from "@/domain/entities/choir";
import {
  classifySongBadge,
  normalizeSearchText,
} from "@/domain/services/song.service";
import { useI18n } from "@/i18n/use-i18n";
import {
  fetchPresentations,
  fetchSongs,
} from "@/presentation/lib/api-client";
import {
  CollectionEmptyState,
  ListErrorState,
  ListSkeleton,
  SearchEmptyState,
} from "../molecules/ListStateView";
import { RepertoireFilters } from "../molecules/RepertoireFilters";
import { SongCard } from "../molecules/SongCard";
import { SongViewerModal } from "../molecules/SongViewerModal";
import { ScreenHeader } from "./ScreenHeader";

export function RepertoireScreen() {
  const { t } = useI18n();
  const [role, toggleRole] = useUserRole();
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
        (p) => p.published !== false && p.status !== "arquivada"
      );
      const publishedSongs = songsRes.songs.filter((s) => s.published);
      setPresentations(publishedPresentations);
      setSongs(publishedSongs);
    } catch {
      setError(t.states.errorDescription);
    } finally {
      setLoading(false);
    }
  }, [t.states.errorDescription]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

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

  const presentationMap = useMemo(
    () => new Map(presentations.map((p) => [p.id, p.name])),
    [presentations]
  );

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-12">
      <ScreenHeader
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

        {!loading && !error && filteredSongs.length > 0 && (
          <section className="bg-white border border-[#E5E7E6] rounded-[16px] p-4 sm:p-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3" data-testid="repertoire-list">
              {filteredSongs.map((song, idx) => {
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
                    presentationName={presentationMap.get(song.presentationId)}
                    badge={badge}
                    onClick={() => {
                      setSeenSongs((prev) => ({ ...prev, [song.id]: true }));
                      setViewingSong(song);
                    }}
                  />
                );
              })}
            </div>
          </section>
        )}
      </main>

      <SongViewerModal song={viewingSong} onClose={() => setViewingSong(null)} />
    </div>
  );
}
