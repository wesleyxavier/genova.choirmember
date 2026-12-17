"use client";

import { useCallback, useEffect, useState } from "react";
import { useUserRole } from "@/application/hooks/use-user-role";
import type { Choir, Notice, Presentation, Song } from "@/domain/entities/choir";
import { computeSongStatus } from "@/domain/services/song.service";
import { useI18n } from "@/i18n/use-i18n";
import {
  type ChoristerProfile,
  fetchChoir,
  fetchNotices,
  fetchPresentations,
  fetchSongs,
  getChoristerProfile,
} from "@/presentation/lib/api-client";
import {
  ListErrorState,
  ListSkeleton,
} from "../molecules/ListStateView";
import { HomeChoristerSection } from "./HomeChoristerSection";
import { HomeConductorSection } from "./HomeConductorSection";
import { ScreenHeader } from "./ScreenHeader";

export function HomeScreen() {
  const { t } = useI18n();
  const [role, toggleRole] = useUserRole();
  const [choir, setChoir] = useState<Choir | null>(null);
  const [presentations, setPresentations] = useState<Presentation[]>([]);
  const [songs, setSongs] = useState<Song[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [profile, setProfile] = useState<ChoristerProfile>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [choirRes, presRes, songsRes, noticesRes] = await Promise.all([
        fetchChoir(),
        fetchPresentations(),
        fetchSongs(),
        fetchNotices().catch(() => ({ notices: [] as Notice[], fromCache: false })),
      ]);
      setChoir(choirRes.choir);
      setPresentations(presRes.presentations);
      setSongs(songsRes.songs);
      setNotices(noticesRes.notices);
    } catch {
      setError(t.states.errorDescription);
    } finally {
      setLoading(false);
    }
  }, [t.states.errorDescription]);

  useEffect(() => {
    setProfile(getChoristerProfile());
    const onProfileChange = () => setProfile(getChoristerProfile());
    window.addEventListener("choirmember-profile-change", onProfileChange);
    void loadData();
    return () => {
      window.removeEventListener("choirmember-profile-change", onProfileChange);
    };
  }, [loadData, role]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }

  async function copyLink() {
    const url = typeof window !== "undefined" ? window.location.origin : "";
    await navigator.clipboard?.writeText(url);
    showToast(t.home.linkCopied);
  }

  const publishedPresentations = presentations.filter(
    (p) => p.published !== false && p.status !== "arquivada"
  );
  const currentPresentation =
    publishedPresentations.find(
      (p) => p.status === "publicada" || p.status === "current"
    ) ??
    presentations.find(
      (p) => p.status === "publicada" || p.status === "current"
    ) ??
    presentations[0] ??
    null;

  const visibleSongs =
    role === "conductor" ? songs : songs.filter((s) => s.published);
  const currentSongs = currentPresentation
    ? visibleSongs.filter((s) => {
        if (currentPresentation.songs && currentPresentation.songs.length > 0) {
          return currentPresentation.songs.some((ref) => ref.songId === s.id);
        }
        return s.presentationId === currentPresentation.id;
      })
    : visibleSongs;

  const readyCount = currentSongs.filter(
    (s) => computeSongStatus(s) === "ready"
  ).length;
  const activeNotice = notices.find((n) => n.active) ?? notices[0] ?? null;

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-12">
      <ScreenHeader
        active="home"
        role={role}
        onToggleRole={toggleRole}
        title={choir?.name ?? t.common.choirName}
      />

      <main className="max-w-[1200px] mx-auto px-4 md:px-6 py-6 md:py-8">
        {loading && <ListSkeleton count={4} />}

        {!loading && error && (
          <ListErrorState message={error} onRetry={() => void loadData()} />
        )}

        {!loading && !error && choir && role === "conductor" && (
          <HomeConductorSection
            choir={choir}
            presentations={presentations}
            songs={songs}
            currentSongs={currentSongs}
            activeNotice={activeNotice}
            readyCount={readyCount}
            totalCurrentSongs={currentSongs.length}
            currentPresentation={currentPresentation}
            onCopyLink={copyLink}
          />
        )}

        {!loading && !error && choir && role === "chorister" && (
          <HomeChoristerSection
            choir={choir}
            currentPresentation={currentPresentation}
            currentSongs={currentSongs}
            activeNotice={activeNotice}
            profile={profile}
          />
        )}
      </main>

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 right-4 z-50 bg-[#1F6B4A] text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
