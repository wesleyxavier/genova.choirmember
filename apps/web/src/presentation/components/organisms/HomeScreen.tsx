"use client";

import { useEffect, useState } from "react";
import { useUserRole } from "@/application/hooks/use-user-role";
import type { HomeDataDto } from "@/application/use-cases/home/load-home.usecase";
import { loadHomeUseCase } from "@/di/container";
import { computeSongStatus } from "@/domain/services/song.service";
import { useI18n } from "@/i18n/use-i18n";
import { DEFAULT_CHOIR_SLUG } from "@/infrastructure/config/env";
import { BottomNav } from "./BottomNav";
import { HomeChoristerSection } from "./HomeChoristerSection";
import { HomeConductorSection } from "./HomeConductorSection";
import { ScreenHeader } from "./ScreenHeader";

export function HomeScreen() {
  const { t } = useI18n();
  const [role, toggleRole] = useUserRole();
  const [data, setData] = useState<HomeDataDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadHomeUseCase
      .execute(DEFAULT_CHOIR_SLUG)
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {
        if (active) setError(t.home.loadError);
      });
    return () => {
      active = false;
    };
  }, [t.home.loadError]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }

  async function copyLink() {
    const url = typeof window !== "undefined" ? window.location.origin : "";
    await navigator.clipboard?.writeText(url);
    showToast(t.home.linkCopied);
  }

  const currentSongs = data
    ? data.currentPresentation
      ? data.publishedSongs.filter((s) => s.presentationId === data.currentPresentation?.id)
      : data.publishedSongs
    : [];
  const readyCount = currentSongs.filter((s) => computeSongStatus(s) === "ready").length;
  const featuredSong = currentSongs[0] ?? data?.publishedSongs[0] ?? null;

  return (
    <div className="min-h-screen bg-[#F8F1E6] pb-20 md:pb-10">
      <ScreenHeader
        active="home"
        role={role}
        onToggleRole={toggleRole}
        badge={role === "conductor" ? t.home.conductorPanel : undefined}
        eyebrow={role === "conductor" ? t.home.conductorGreeting : t.home.choristerGreeting}
        title={data?.choir.name ?? t.common.choirName}
        subtitle={role === "chorister" ? t.home.choristerSubtitle : undefined}
      />

      <main className="max-w-6xl mx-auto px-4 md:px-8 py-6">
        {error && (
          <div className="coral-card p-4 text-sm text-[#B83B35] mb-4">{error}</div>
        )}

        {!data && !error && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="coral-card h-56 animate-pulse" />
            <div className="coral-card h-56 animate-pulse" />
          </div>
        )}

        {data && role === "conductor" && (
          <HomeConductorSection
            data={data}
            featuredSong={featuredSong}
            readyCount={readyCount}
            totalCurrentSongs={currentSongs.length}
            onCopyLink={copyLink}
          />
        )}

        {data && role === "chorister" && (
          <HomeChoristerSection
            data={data}
            featuredSong={featuredSong}
            currentSongs={currentSongs}
          />
        )}
      </main>

      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-50 bg-[#1F5236] text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-lg">
          {toast}
        </div>
      )}

      <BottomNav active="home" role={role} />
    </div>
  );
}
