"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Copy,
  ExternalLink,
  Music,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useAuthSession } from "@/client/application/hooks/use-user-role";
import type { PresentationStatus } from "@/shared/domain/constants/choir.constants";
import type { Presentation, PresentationSongRef, Song } from "@/shared/domain/entities/choir";
import { computeSongStatus, normalizeSearchText } from "@/shared/domain/services/song.service";
import { useI18n } from "@/client/i18n/use-i18n";
import {
  UnauthorizedSessionError,
  fetchPresentations,
  fetchSongs,
  savePresentationApi,
} from "@/client/presentation/lib/api-client";
import { FeedbackBanner } from "@/client/presentation/components/molecules/FeedbackBanner";
import {
  ListErrorState,
  ListSkeleton,
} from "@/client/presentation/components/molecules/ListStateView";
import { SongViewerModal } from "@/client/presentation/components/molecules/SongViewerModal";
import { AppHeader } from "@/client/presentation/components/organisms/AppHeader";

export default function PresentationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const { mode: role, toggleRole, verified, authenticated } = useAuthSession();

  useEffect(() => {
    if (verified && !authenticated && navigator.onLine) {
      router.replace(`/entrar?next=${encodeURIComponent(`/apresentacoes/${id}`)}`);
    }
  }, [verified, authenticated, id, router]);

  const [presentation, setPresentation] = useState<Presentation | null>(null);
  const [allSongs, setAllSongs] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSearch, setDrawerSearch] = useState("");
  const [viewingSong, setViewingSong] = useState<Song | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [presRes, songsRes] = await Promise.all([
        fetchPresentations(),
        fetchSongs({ includeTrash: role === "conductor" }),
      ]);
      const found = presRes.presentations.find((p) => p.id === id) ?? null;
      setPresentation(found);
      setAllSongs(songsRes.songs);
    } catch {
      setError(t.states.errorDescription);
    } finally {
      setLoading(false);
    }
  }, [id, role, t.states.errorDescription]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const songsById = useMemo(
    () => new Map(allSongs.map((s) => [s.id, s])),
    [allSongs]
  );

  // Ordered song refs (keeps trashed songs in original position for conductor APR-18)
  const orderedRefs = useMemo<PresentationSongRef[]>(() => {
    if (!presentation) return [];
    if (presentation.songs && presentation.songs.length > 0) {
      return [...presentation.songs].sort((a, b) => a.order - b.order);
    }
    return allSongs
      .filter((s) => s.presentationId === presentation.id && !s.deleteAt)
      .map((s, idx) => ({ songId: s.id, order: idx + 1 }));
  }, [presentation, allSongs]);

  const pendingInPresentation = useMemo(() => {
    return orderedRefs.filter((ref) => {
      const song = songsById.get(ref.songId);
      if (!song || song.deleteAt) return false;
      return computeSongStatus(song) !== "ready";
    });
  }, [orderedRefs, songsById]);

  const drawerCandidates = useMemo(() => {
    const existingIds = new Set(orderedRefs.map((r) => r.songId));
    const q = normalizeSearchText(drawerSearch);
    return allSongs.filter((s) => {
      if (s.deleteAt) return false;
      if (existingIds.has(s.id)) return false;
      if (q && !normalizeSearchText(s.title).includes(q)) return false;
      return true;
    });
  }, [allSongs, orderedRefs, drawerSearch]);

  async function persistPresentation(
    nextRefs: PresentationSongRef[],
    nextStatus?: PresentationStatus,
    nextPublished?: boolean
  ) {
    if (!presentation) return;
    try {
      const updated = await savePresentationApi({
        id: presentation.id,
        name: presentation.name,
        driveUrl: presentation.driveUrl,
        status: nextStatus ?? presentation.status,
        published:
          nextPublished !== undefined ? nextPublished : presentation.published,
        order: presentation.order,
        songs: nextRefs.map((r, i) => ({ ...r, order: i + 1 })),
      });
      setPresentation(updated);
    } catch (err) {
      if (err instanceof UnauthorizedSessionError) {
        setFeedback({ type: "error", message: t.authPin.sessionExpiredWarning });
      } else {
        setFeedback({ type: "error", message: t.manage.feedbackError });
      }
    }
  }

  async function moveSong(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= orderedRefs.length) return;
    const copy = [...orderedRefs];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    await persistPresentation(copy);
  }

  async function handleDrop(targetIdx: number) {
    if (dragIndex === null || dragIndex === targetIdx) {
      setDragIndex(null);
      return;
    }
    const copy = [...orderedRefs];
    const [item] = copy.splice(dragIndex, 1);
    copy.splice(targetIdx, 0, item);
    setDragIndex(null);
    await persistPresentation(copy);
  }

  async function addSong(songId: string) {
    const nextRefs = [
      ...orderedRefs,
      { songId, order: orderedRefs.length + 1 },
    ];
    await persistPresentation(nextRefs);
  }

  async function removeSong(songId: string) {
    const nextRefs = orderedRefs.filter((r) => r.songId !== songId);
    await persistPresentation(nextRefs);
  }

  async function copyPublicLink() {
    const url = typeof window !== "undefined" ? window.location.href : "";
    await navigator.clipboard?.writeText(url);
    setFeedback({ type: "success", message: t.presentations.linkCopied });
  }

  const isPublished =
    presentation != null &&
    presentation.published !== false &&
    presentation.status !== "preparacao" &&
    presentation.status !== "arquivada";

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-12">
      <AppHeader
        active={role === "conductor" ? "presentations" : "repertoire"}
        role={role}
        onToggleRole={toggleRole}
      />

      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={role === "conductor" ? "/apresentacoes" : "/repertorio"}
            className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-bold text-[#1F6B4A] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>
              {role === "conductor"
                ? t.presentations.title
                : t.repertoire.title}
            </span>
          </Link>

          {presentation && (
            <button
              type="button"
              onClick={() => void copyPublicLink()}
              className="coral-pill-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs"
            >
              <Copy className="w-3.5 h-3.5 text-[#1F6B4A]" aria-hidden="true" />
              <span>{t.presentations.copyPublicLink}</span>
            </button>
          )}
        </div>

        {feedback && (
          <FeedbackBanner
            type={feedback.type}
            message={feedback.message}
            onDismiss={() => setFeedback(null)}
          />
        )}

        {loading && <ListSkeleton count={3} />}

        {!loading && error && (
          <ListErrorState message={error} onRetry={() => void loadData()} />
        )}

        {!loading && !error && !presentation && (
          <div className="coral-card p-8 text-center space-y-3">
            <h1 className="text-lg font-bold text-[#111827]">
              {role === "chorister"
                ? t.presentations.unavailableTitle
                : t.states.notFoundTitle}
            </h1>
            <p className="text-sm text-[#4B5563]">{t.states.notFoundDescription}</p>
            <Link
              href="/"
              className="coral-btn-primary inline-flex items-center px-5 py-2 text-sm"
            >
              {t.states.backHome}
            </Link>
          </div>
        )}

        {!loading && !error && presentation && (
          <>
            <section className="coral-card p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-[#111827]">
                    {presentation.name}
                  </h1>
                  <p className="text-xs text-[#4B5563] mt-1">
                    {t.presentations.songsCount.replace(
                      "{count}",
                      String(orderedRefs.length)
                    )}
                  </p>
                </div>

                {presentation.driveUrl && (
                  <a
                    href={presentation.driveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full bg-[#EAF4EE] px-4 py-2 text-xs font-bold text-[#1F6B4A] hover:bg-[#DCEEE3]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.presentations.generalMaterial}</span>
                  </a>
                )}
              </div>

              {role === "conductor" && (
                <div className="pt-3 border-t border-[#E5E7E6] space-y-3">
                  <div className="rounded-xl bg-[#EEF0EF] p-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      {pendingInPresentation.length === 0 ? (
                        <>
                          <CheckCircle2
                            className="w-4 h-4 text-[#1F6B4A]"
                            aria-hidden="true"
                          />
                          <span className="text-[#1F6B4A]">
                            {t.presentations.checklistReady}
                          </span>
                        </>
                      ) : (
                        <>
                          <AlertTriangle
                            className="w-4 h-4 text-[#4B5563]"
                            aria-hidden="true"
                          />
                          <span className="text-[#4B5563]">
                            {t.presentations.checklistPending.replace(
                              "{count}",
                              String(pendingInPresentation.length)
                            )}
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!isPublished ? (
                        <button
                          type="button"
                          onClick={() =>
                            void persistPresentation(
                              orderedRefs,
                              "publicada",
                              true
                            )
                          }
                          className="coral-btn-primary px-4 py-2 text-xs"
                        >
                          {pendingInPresentation.length > 0
                            ? t.presentations.publishWithPending
                            : t.presentations.publish}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            void persistPresentation(
                              orderedRefs,
                              "preparacao",
                              false
                            )
                          }
                          className="coral-pill-btn px-4 py-2 text-xs"
                        >
                          {t.presentations.unpublish}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          void persistPresentation(orderedRefs, "realizada", true)
                        }
                        className="coral-pill-btn px-4 py-2 text-xs"
                      >
                        {t.presentations.markDone}
                      </button>

                      <button
                        type="button"
                        onClick={() => setDrawerOpen(true)}
                        data-testid="open-add-songs-drawer"
                        className="coral-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.presentations.addSongs}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>

            <ul className="space-y-2.5" data-testid="presentation-songs-list">
              {orderedRefs.map((ref, idx) => {
                const song = songsById.get(ref.songId);
                if (!song || song.deleteAt) {
                  if (role !== "conductor") return null;
                  return (
                    <li
                      key={ref.songId}
                      data-testid="trashed-song-placeholder"
                      className="rounded-2xl border border-dashed border-[#E5E7E6] bg-[#EEF0EF] p-4 flex items-center justify-between gap-3 text-xs text-[#4B5563]"
                    >
                      <span>
                        {idx + 1}. {t.presentations.inTrashPlaceholder}
                      </span>
                      <Link
                        href="/lixeira"
                        className="font-bold text-[#1F6B4A] hover:underline"
                      >
                        {t.navV3.trash}
                      </Link>
                    </li>
                  );
                }

                return (
                  <li
                    key={song.id}
                    draggable={role === "conductor"}
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => void handleDrop(idx)}
                    className="coral-music-card p-4 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => setViewingSong(song)}
                      className="min-h-[44px] flex-1 flex items-center gap-3 text-left min-w-0"
                    >
                      <span className="w-7 h-7 rounded-full bg-[#EAF4EE] text-[#1F6B4A] text-xs font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-[#111827] truncate">
                          {song.title}
                        </p>
                        {song.note && (
                          <p className="text-xs text-[#4B5563] truncate">
                            {song.note}
                          </p>
                        )}
                      </div>
                    </button>

                    {role === "conductor" && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label={`${t.presentations.reorderUp} ${song.title}`}
                          disabled={idx === 0}
                          onClick={() => void moveSong(idx, -1)}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#4B5563] hover:bg-[#EEF0EF] disabled:opacity-40"
                        >
                          <ArrowUp className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`${t.presentations.reorderDown} ${song.title}`}
                          disabled={idx === orderedRefs.length - 1}
                          onClick={() => void moveSong(idx, 1)}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#4B5563] hover:bg-[#EEF0EF] disabled:opacity-40"
                        >
                          <ArrowDown className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`${t.presentations.removeSong} ${song.title}`}
                          onClick={() => void removeSong(song.id)}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#B71C1C] hover:bg-[#FDECEA]"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </main>

      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.presentations.addSongs}
          className="fixed inset-0 z-50 bg-black/50 flex justify-end"
        >
          <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
            <div className="flex items-center justify-between border-b border-[#E5E7E6] px-5 py-4">
              <h2 className="text-base font-bold text-[#111827]">
                {t.presentations.addSongs}
              </h2>
              <button
                type="button"
                aria-label={t.common.close}
                onClick={() => setDrawerOpen(false)}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg hover:bg-[#EEF0EF]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-4 border-b border-[#E5E7E6]">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#4B5563] absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={drawerSearch}
                  onChange={(e) => setDrawerSearch(e.target.value)}
                  placeholder={t.presentations.searchSongsPlaceholder}
                  className="min-h-[44px] w-full rounded-xl border border-[#E5E7E6] bg-white pl-10 pr-4 py-2 text-sm"
                />
              </div>
            </div>

            <ul className="flex-1 overflow-y-auto divide-y divide-[#E5E7E6] p-4">
              {drawerCandidates.map((song) => (
                <li
                  key={song.id}
                  className="py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Music className="w-4 h-4 text-[#1F6B4A] shrink-0" aria-hidden="true" />
                    <span className="text-sm font-semibold text-[#111827] truncate">
                      {song.title}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void addSong(song.id)}
                    className="min-h-[44px] rounded-full bg-[#EAF4EE] px-3.5 text-xs font-bold text-[#1F6B4A] hover:bg-[#DCEEE3] shrink-0"
                  >
                    + {t.common.create}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <SongViewerModal song={viewingSong} role={role} onClose={() => setViewingSong(null)} />
    </div>
  );
}
