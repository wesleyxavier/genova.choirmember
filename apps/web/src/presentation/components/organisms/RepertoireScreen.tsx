"use client";

import { useEffect, useMemo, useState } from "react";
import { useUserRole } from "@/application/hooks/use-user-role";
import type { RepertoireDataDto } from "@/application/use-cases/repertoire/list-repertoire.usecase";
import { listRepertoireUseCase } from "@/di/container";
import { classifySongBadge } from "@/domain/services/song.service";
import { useI18n } from "@/i18n/use-i18n";
import { DEFAULT_CHOIR_SLUG } from "@/infrastructure/config/env";
import { RepertoireFilters } from "../molecules/RepertoireFilters";
import { SongCard } from "../molecules/SongCard";
import { BottomNav } from "./BottomNav";
import { ScreenHeader } from "./ScreenHeader";

export function RepertoireScreen() {
  const { t } = useI18n();
  const [role, toggleRole] = useUserRole();
  const [data, setData] = useState<RepertoireDataDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedPresentationId, setSelectedPresentationId] = useState<string>("all");
  const [seenSongs, setSeenSongs] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listRepertoireUseCase
      .execute(DEFAULT_CHOIR_SLUG, true)
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }

  const filteredSongs = useMemo(() => {
    if (!data) return [];
    const byPresentation =
      selectedPresentationId === "all"
        ? data.songs
        : data.songs.filter((s) => s.presentationId === selectedPresentationId);
    return listRepertoireUseCase.filterByTitle(byPresentation, search);
  }, [data, selectedPresentationId, search]);

  const presentationMap = useMemo(
    () => new Map((data?.presentations ?? []).map((p) => [p.id, p.name])),
    [data]
  );

  return (
    <div className="min-h-screen bg-[#F8F1E6] pb-20 md:pb-10">
      <ScreenHeader
        active="repertoire"
        title={t.repertoire.title}
        role={role}
        onToggleRole={toggleRole}
      />

      <main className="max-w-6xl mx-auto px-4 md:px-8 py-5 space-y-4">
        <RepertoireFilters
          search={search}
          onSearchChange={setSearch}
          presentations={data?.presentations ?? []}
          selectedPresentationId={selectedPresentationId}
          onSelectPresentation={setSelectedPresentationId}
        />

        {loading ? (
          <div
            aria-label={t.common.loading}
            className="grid grid-cols-1 md:grid-cols-2 gap-3"
          >
            <div className="coral-music-card h-20 animate-pulse" />
            <div className="coral-music-card h-20 animate-pulse" />
          </div>
        ) : filteredSongs.length === 0 ? (
          <div className="coral-card p-8 text-center space-y-3">
            <p className="font-bold text-sm text-[#2B2118]">
              {t.repertoire.emptyTitle}
            </p>
            <p className="text-xs text-[#6B5B4B]">
              {t.repertoire.emptyDescription}
            </p>
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="px-4 py-2 rounded-full bg-[#1F5236] text-white text-xs font-bold"
              >
                {t.common.cancel}
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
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
                    showToast(t.nav.soon);
                  }}
                />
              );
            })}
          </div>
        )}
      </main>

      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-50 bg-[#1F5236] text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-lg">
          {toast}
        </div>
      )}

      <BottomNav active="repertoire" role={role} />
    </div>
  );
}
