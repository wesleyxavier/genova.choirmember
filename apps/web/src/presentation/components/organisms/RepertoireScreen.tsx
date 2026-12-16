"use client";

import { RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useUserRole } from "@/application/hooks/use-user-role";
import type { RepertoireDataDto } from "@/application/use-cases/repertoire/list-repertoire.usecase";
import { listRepertoireUseCase, syncRepertoireFromStorageUseCase } from "@/di/container";
import { classifySongBadge } from "@/domain/services/song.service";
import type { Song } from "@/domain/entities/choir";
import { useI18n } from "@/i18n/use-i18n";
import { DEFAULT_CHOIR_SLUG } from "@/infrastructure/config/env";
import { RepertoireFilters } from "../molecules/RepertoireFilters";
import { SongCard } from "../molecules/SongCard";
import { SongViewerModal } from "../molecules/SongViewerModal";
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
  const [hasConfiguredProvider, setHasConfiguredProvider] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [viewingSong, setViewingSong] = useState<Song | null>(null);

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

    fetch("/api/storage/providers")
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { providers?: { configured?: boolean }[] } | null) => {
        if (!active || !payload?.providers) return;
        setHasConfiguredProvider(payload.providers.some((p) => p.configured === true));
      })
      .catch(() => {
        // Ignore offline/network errors when checking optional cloud providers
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleSync() {
    if (syncing) return;
    setSyncing(true);
    try {
      const result = await syncRepertoireFromStorageUseCase.execute(DEFAULT_CHOIR_SLUG);
      const refreshed = await listRepertoireUseCase.execute(DEFAULT_CHOIR_SLUG, true);
      setData(refreshed);
      if (result.errors.length > 0) {
        const errorMessage = result.errors.join("; ");
        showToast(
          result.importedCount > 0
            ? `${t.repertoire.syncSuccess.replace("{count}", String(result.importedCount))} (${errorMessage})`
            : errorMessage
        );
      } else {
        showToast(t.repertoire.syncSuccess.replace("{count}", String(result.importedCount)));
      }
    } catch {
      showToast(t.manage.feedbackError);
    } finally {
      setSyncing(false);
    }
  }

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

  const moreSongsClassName =
    "bg-[#F6E0BF] text-[#2B2118] hover:bg-[#F8E2C2] rounded-full px-6 py-2.5 text-sm font-bold inline-flex items-center gap-2 transition-colors";

  const moreSongsButton =
    role === "conductor" ? (
      <Link href="/gerenciar" className={moreSongsClassName}>
        {t.repertoire.moreSongs}
      </Link>
    ) : null;

  return (
    <div className="min-h-screen bg-[#F8F1E6] pb-20 md:pb-10">
      <ScreenHeader
        active="repertoire"
        title={t.repertoire.title}
        role={role}
        onToggleRole={toggleRole}
      />

      <main className="max-w-6xl mx-auto px-4 md:px-8 py-5 space-y-4">
        <h1 className="font-serif-hero text-2xl font-bold text-[#2B2118]">
          {t.repertoire.title}
        </h1>
        <RepertoireFilters
          search={search}
          onSearchChange={setSearch}
          presentations={data?.presentations ?? []}
          selectedPresentationId={selectedPresentationId}
          onSelectPresentation={setSelectedPresentationId}
        />

        {hasConfiguredProvider && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void handleSync()}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F1E6D6] text-[#2B2118] hover:bg-[#EADDCB] text-xs font-bold transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
              {t.repertoire.syncStorage}
            </button>
          </div>
        )}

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
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="px-4 py-2 rounded-full bg-[#1F5236] text-white text-xs font-bold"
                >
                  {t.common.cancel}
                </button>
              )}
              {moreSongsButton}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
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
                      setViewingSong(song);
                    }}
                  />
                );
              })}
            </div>
            {moreSongsButton && (
              <div className="flex justify-center pt-1">{moreSongsButton}</div>
            )}
          </div>
        )}
      </main>

      {viewingSong && (
        <SongViewerModal
          song={viewingSong}
          presentationName={presentationMap.get(viewingSong.presentationId)}
          onClose={() => setViewingSong(null)}
        />
      )}

      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-50 bg-[#1F5236] text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-lg">
          {toast}
        </div>
      )}

      <BottomNav active="repertoire" role={role} />
    </div>
  );
}
