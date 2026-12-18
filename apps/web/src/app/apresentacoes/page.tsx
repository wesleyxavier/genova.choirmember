"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Archive,
  Calendar,
  ChevronRight,
  CopyPlus,
  Edit2,
  Plus,
  RotateCcw,
} from "lucide-react";
import { useUserRole } from "@/client/application/hooks/use-user-role";
import type { Presentation, Song } from "@/shared/domain/entities/choir";
import { listPresentationDates } from "@/shared/domain/services/home.service";
import { useI18n } from "@/client/i18n/use-i18n";
import {
  UnauthorizedSessionError,
  fetchPresentations,
  fetchSongs,
  savePresentationApi,
  saveSongApi,
} from "@/client/presentation/lib/api-client";
import { localToday } from "@/client/presentation/lib/home-format";
import { FeedbackBanner } from "@/client/presentation/components/molecules/FeedbackBanner";
import {
  CollectionEmptyState,
  ListErrorState,
  ListSkeleton,
} from "@/client/presentation/components/molecules/ListStateView";
import { ConductorGate } from "@/client/presentation/components/organisms/ConductorGate";
import { PresentationFormModal } from "@/client/presentation/components/organisms/PresentationFormModal";
import { AppHeader } from "@/client/presentation/components/organisms/AppHeader";

type PresFilter = "all" | "preparacao" | "publicada" | "realizada" | "arquivada";

function normalizePresStatus(p: Presentation): PresFilter {
  if (p.status === "arquivada") return "arquivada";
  if (p.status === "realizada" || p.status === "past") return "realizada";
  if (p.status === "preparacao" || p.published === false) return "preparacao";
  return "publicada";
}

function formatDdMm(isoDate: string): string {
  const [, month, day] = isoDate.split("-");
  return day && month ? `${day}/${month}` : isoDate;
}

function PresentationsContent() {
  const { t } = useI18n();
  const today = localToday();
  const [role, toggleRole] = useUserRole();
  const [presentations, setPresentations] = useState<Presentation[]>([]);
  const [songs, setSongs] = useState<Song[]>([]);
  const [filter, setFilter] = useState<PresFilter>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Presentation | null>(null);
  const [selectedLooseSongId, setSelectedLooseSongId] = useState("");
  const [looseFrom, setLooseFrom] = useState("");
  const [looseUntil, setLooseUntil] = useState("");
  const [releasingLoose, setReleasingLoose] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [presRes, songsRes] = await Promise.all([
        fetchPresentations(),
        fetchSongs().catch(() => ({ songs: [] as Song[], fromCache: false })),
      ]);
      setPresentations(presRes.presentations);
      setSongs(songsRes.songs.filter((s) => !s.deleteAt));
    } catch {
      setError(t.states.errorDescription);
    } finally {
      setLoading(false);
    }
  }, [t.states.errorDescription]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    if (filter === "all") return presentations;
    return presentations.filter((p) => normalizePresStatus(p) === filter);
  }, [presentations, filter]);

  const linkedSongIds = useMemo(() => {
    const ids = new Set<string>();
    const activePresIds = new Set(presentations.map((p) => p.id));
    for (const p of presentations) {
      for (const ref of p.songs ?? []) ids.add(ref.songId);
    }
    for (const s of songs) {
      if (s.presentationId && activePresIds.has(s.presentationId)) {
        ids.add(s.id);
      }
    }
    return ids;
  }, [presentations, songs]);

  const looseActiveSongs = useMemo(
    () =>
      songs.filter(
        (s) =>
          !linkedSongIds.has(s.id) &&
          s.status === "ativa" &&
          s.published !== false
      ),
    [songs, linkedSongIds]
  );

  const looseCandidates = useMemo(
    () =>
      songs.filter(
        (s) =>
          !linkedSongIds.has(s.id) &&
          (s.status !== "ativa" || s.published === false)
      ),
    [songs, linkedSongIds]
  );

  function openNewModal() {
    setFeedback(null);
    setEditing(null);
    setModalOpen(true);
  }

  function openEditModal(p: Presentation) {
    setFeedback(null);
    setEditing(p);
    setModalOpen(true);
  }

  async function handleDuplicate(p: Presentation) {
    try {
      await savePresentationApi({
        name: `${p.name} (cópia)`,
        status: "preparacao",
        published: false,
        driveUrl: p.driveUrl,
        order: presentations.length + 1,
        songs: p.songs ?? [],
        dates: listPresentationDates(p),
      });
      await loadData();
    } catch (err) {
      if (err instanceof UnauthorizedSessionError) {
        setFeedback({ type: "error", message: t.authPin.sessionExpiredWarning });
      } else {
        setFeedback({ type: "error", message: t.manage.feedbackError });
      }
    }
  }

  async function handleArchiveToggle(p: Presentation) {
    const isArchived = p.status === "arquivada";
    try {
      await savePresentationApi({
        id: p.id,
        name: p.name,
        status: isArchived ? "preparacao" : "arquivada",
        published: false,
      });
      await loadData();
    } catch (err) {
      if (err instanceof UnauthorizedSessionError) {
        setFeedback({ type: "error", message: t.authPin.sessionExpiredWarning });
      } else {
        setFeedback({ type: "error", message: t.manage.feedbackError });
      }
    }
  }

  async function handleReleaseLooseSong(e: React.FormEvent) {
    e.preventDefault();
    const target = songs.find((s) => s.id === selectedLooseSongId);
    if (!target) return;
    if (looseFrom && looseUntil && looseUntil < looseFrom) {
      setFeedback({ type: "error", message: t.presentations.invalidPeriodError });
      return;
    }
    setReleasingLoose(true);
    try {
      await saveSongApi({
        id: target.id,
        title: target.title,
        presentationId: "",
        status: "ativa",
        published: true,
        activeFrom: looseFrom || null,
        activeUntil: looseUntil || null,
      });
      setSelectedLooseSongId("");
      setLooseFrom("");
      setLooseUntil("");
      await loadData();
      setFeedback({ type: "success", message: t.manage.feedbackSongSaved });
    } catch {
      setFeedback({ type: "error", message: t.manage.feedbackError });
    } finally {
      setReleasingLoose(false);
    }
  }

  async function handleDeactivateLooseSong(song: Song) {
    try {
      await saveSongApi({
        id: song.id,
        title: song.title,
        status: "disponivel",
        published: true,
        activeFrom: null,
        activeUntil: null,
      });
      await loadData();
      setFeedback({ type: "success", message: t.manage.feedbackSongSaved });
    } catch {
      setFeedback({ type: "error", message: t.manage.feedbackError });
    }
  }

  function statusBadge(p: Presentation) {
    const st = normalizePresStatus(p);
    if (st === "publicada") {
      if (p.activeFrom && today < p.activeFrom) {
        return {
          label: t.presentations.scheduledFor.replace("{date}", formatDdMm(p.activeFrom)),
          cls: "bg-[#EEF0EF] text-[#4B5563]",
        };
      }
      if (p.activeUntil && today > p.activeUntil) {
        return { label: t.presentations.statusEnded, cls: "bg-[#EEF0EF] text-[#4B5563]" };
      }
      return { label: t.presentations.statusPublished, cls: "bg-[#EAF4EE] text-[#1F6B4A]" };
    }
    if (st === "realizada") {
      return { label: t.presentations.statusDone, cls: "bg-[#EEF0EF] text-[#111827]" };
    }
    if (st === "arquivada") {
      return { label: t.presentations.statusArchived, cls: "bg-[#EEF0EF] text-[#4B5563]" };
    }
    return { label: t.presentations.statusPrep, cls: "bg-[#EEF0EF] text-[#4B5563]" };
  }

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-12">
      <AppHeader active="presentations" role={role} onToggleRole={toggleRole} />

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#111827]">
              {t.presentations.title}
            </h1>
            <p className="text-sm text-[#4B5563] mt-0.5">
              {t.presentations.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={openNewModal}
            data-testid="new-presentation-btn"
            className="coral-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-sm"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{t.presentations.newPresentation}</span>
          </button>
        </div>

        {feedback && (
          <FeedbackBanner
            type={feedback.type}
            message={feedback.message}
            onDismiss={() => setFeedback(null)}
          />
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["all", t.presentations.filterAll],
              ["preparacao", t.presentations.filterPrep],
              ["publicada", t.presentations.filterPublished],
              ["realizada", t.presentations.filterDone],
              ["arquivada", t.presentations.filterArchived],
            ] as [PresFilter, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`min-h-[44px] rounded-full px-3.5 text-xs font-bold transition-colors ${
                filter === key
                  ? "bg-[#1F6B4A] text-white"
                  : "border border-[#E5E7E6] bg-white text-[#4B5563] hover:bg-[#EEF0EF]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {loading && <ListSkeleton count={3} />}

        {!loading && error && (
          <ListErrorState message={error} onRetry={() => void loadData()} />
        )}

        {!loading && !error && filtered.length === 0 && (
          <CollectionEmptyState
            title={t.presentations.emptyTitle}
            description={t.presentations.emptyDescription}
            action={
              <button
                type="button"
                onClick={openNewModal}
                className="coral-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-sm"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{t.presentations.newPresentation}</span>
              </button>
            }
          />
        )}

        {!loading && !error && filtered.length > 0 && (
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3" data-testid="presentations-list">
            {filtered.map((pres) => {
              const badge = statusBadge(pres);
              const songCount = pres.songs?.length ?? 0;
              return (
                <li key={pres.id} className="coral-card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/apresentacoes/${pres.id}`}
                      className="min-w-0 flex-1 group"
                    >
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-[#1F6B4A] shrink-0" aria-hidden="true" />
                        <p className="font-bold text-base text-[#111827] group-hover:text-[#1F6B4A] truncate">
                          {pres.name}
                        </p>
                      </div>
                      <p className="text-xs text-[#4B5563] mt-1">
                        {[
                          listPresentationDates(pres).map(formatDdMm).join(", "),
                          t.presentations.songsCount.replace("{count}", String(songCount)),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </Link>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold shrink-0 ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E7E6]">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`${t.common.edit} ${pres.name}`}
                        onClick={() => openEditModal(pres)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#4B5563] hover:bg-[#EEF0EF]"
                      >
                        <Edit2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`${t.presentations.duplicate} ${pres.name}`}
                        onClick={() => void handleDuplicate(pres)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#4B5563] hover:bg-[#EEF0EF]"
                      >
                        <CopyPlus className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`${pres.status === "arquivada" ? t.presentations.restore : t.presentations.archive} ${pres.name}`}
                        onClick={() => void handleArchiveToggle(pres)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#4B5563] hover:bg-[#EEF0EF]"
                      >
                        {pres.status === "arquivada" ? (
                          <RotateCcw className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Archive className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>

                    <Link
                      href={`/apresentacoes/${pres.id}`}
                      className="min-h-[44px] inline-flex items-center gap-1 rounded-full bg-[#EAF4EE] px-4 py-2 text-xs font-bold text-[#1F6B4A] hover:bg-[#DCEEE3]"
                    >
                      <span>{t.common.open}</span>
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {!loading && !error && (
          <section
            data-testid="loose-songs-section"
            className="coral-card p-5 space-y-4"
          >
            <div>
              <h2 className="text-base font-bold text-[#111827]">
                {t.presentations.looseSongsTitle}
              </h2>
              <p className="text-xs text-[#4B5563] mt-0.5">
                {t.presentations.looseSongsSubtitle}
              </p>
            </div>

            {looseCandidates.length > 0 && (
              <form
                onSubmit={handleReleaseLooseSong}
                className="flex flex-wrap items-end gap-2.5"
              >
                <div className="flex-1 min-w-[200px] space-y-1">
                  <label htmlFor="loose-song-select" className="text-xs font-bold text-[#4B5563]">
                    {t.library.title}
                  </label>
                  <select
                    id="loose-song-select"
                    value={selectedLooseSongId}
                    onChange={(e) => setSelectedLooseSongId(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E5E7E6] bg-white px-3 text-sm text-[#111827]"
                  >
                    <option value="">--</option>
                    {looseCandidates.map((song) => (
                      <option key={song.id} value={song.id}>
                        {song.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="loose-from" className="text-[11px] font-semibold text-[#5F6672]">
                    {t.presentations.activeFromLabel}
                  </label>
                  <input
                    id="loose-from"
                    type="date"
                    value={looseFrom}
                    onChange={(e) => setLooseFrom(e.target.value)}
                    className="min-h-[44px] rounded-xl border border-[#E5E7E6] bg-white px-3 text-sm text-[#111827]"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="loose-until" className="text-[11px] font-semibold text-[#5F6672]">
                    {t.presentations.activeUntilLabel}
                  </label>
                  <input
                    id="loose-until"
                    type="date"
                    value={looseUntil}
                    onChange={(e) => setLooseUntil(e.target.value)}
                    className="min-h-[44px] rounded-xl border border-[#E5E7E6] bg-white px-3 text-sm text-[#111827]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!selectedLooseSongId || releasingLoose}
                  data-testid="release-loose-song-btn"
                  className="coral-btn-primary px-4 py-2 text-xs disabled:opacity-40"
                >
                  {t.presentations.releaseSong}
                </button>
              </form>
            )}

            {looseActiveSongs.length > 0 && (
              <ul className="divide-y divide-[#E5E7E6]" data-testid="loose-songs-list">
                {looseActiveSongs.map((song) => {
                  const periodLabel =
                    song.activeFrom || song.activeUntil
                      ? `${song.activeFrom ? formatDdMm(song.activeFrom) : "…"} → ${song.activeUntil ? formatDdMm(song.activeUntil) : "…"}`
                      : t.presentations.statusActiveNow;
                  return (
                    <li
                      key={song.id}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#111827] truncate">
                          {song.title}
                        </p>
                        <p className="text-xs text-[#4B5563]">{periodLabel}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeactivateLooseSong(song)}
                        className="coral-pill-btn px-3 py-1.5 text-xs text-[#9B2C2C]"
                      >
                        {t.presentations.removeActive}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}
      </main>

      {modalOpen && (
        <PresentationFormModal
          editing={editing}
          nextOrder={presentations.length + 1}
          onClose={() => setModalOpen(false)}
          onSaved={() => {
            setModalOpen(false);
            void loadData().then(() =>
              setFeedback({ type: "success", message: t.manage.feedbackPresentationSaved })
            );
          }}
          onError={(message) => setFeedback({ type: "error", message })}
        />
      )}
    </div>
  );
}

export default function PresentationsPage() {
  return (
    <ConductorGate>
      <PresentationsContent />
    </ConductorGate>
  );
}
