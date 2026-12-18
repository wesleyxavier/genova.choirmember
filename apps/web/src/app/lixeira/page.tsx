"use client";

import { useCallback, useEffect, useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { useUserRole } from "@/client/application/hooks/use-user-role";
import type { Song } from "@/shared/domain/entities/choir";
import { useI18n } from "@/client/i18n/use-i18n";
import {
  UnauthorizedSessionError,
  fetchSongs,
  purgeTrashApi,
  restoreSongApi,
} from "@/client/presentation/lib/api-client";
import { openConfirmDialog } from "@/client/presentation/components/molecules/ConfirmDialog";
import { FeedbackBanner } from "@/client/presentation/components/molecules/FeedbackBanner";
import {
  CollectionEmptyState,
  ListErrorState,
  ListSkeleton,
} from "@/client/presentation/components/molecules/ListStateView";
import { ConductorGate } from "@/client/presentation/components/organisms/ConductorGate";
import { AppHeader } from "@/client/presentation/components/organisms/AppHeader";

function TrashContent() {
  const { t } = useI18n();
  const [role, toggleRole] = useUserRole();
  const [songs, setSongs] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const loadTrash = useCallback(async (runOpportunisticPurge = false) => {
    setLoading(true);
    setError(null);
    try {
      if (runOpportunisticPurge) {
        const purged = await purgeTrashApi({ purgeExpired: true }).catch(() => {
          setFeedback({ type: "error", message: t.trash.purgeError });
          return { purgedCount: 0 };
        });
        if (purged.purgedCount > 0) {
          setFeedback({
            type: "success",
            message: t.trash.purgedFeedback.replace(
              "{count}",
              String(purged.purgedCount)
            ),
          });
        }
      }
      const res = await fetchSongs({ trashOnly: true });
      setSongs(res.songs);
    } catch {
      setError(t.states.errorDescription);
    } finally {
      setLoading(false);
    }
  }, [t.states.errorDescription, t.trash.purgedFeedback, t.trash.purgeError]);

  useEffect(() => {
    void loadTrash(true);
  }, [loadTrash]);

  function getDaysRemaining(deleteAt?: string | null): number {
    if (!deleteAt) return 30;
    const diffMs = new Date(deleteAt).getTime() - Date.now();
    return Math.max(0, Math.ceil(diffMs / 86400000));
  }

  async function handleRestore(song: Song) {
    setBusy(true);
    try {
      await restoreSongApi(song.id);
      await loadTrash(false);
    } catch (err) {
      if (err instanceof UnauthorizedSessionError) {
        setFeedback({ type: "error", message: t.authPin.sessionExpiredWarning });
      } else {
        setFeedback({ type: "error", message: t.manage.feedbackError });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDeletePermanently(song: Song) {
    const confirmed = await openConfirmDialog({
      title: t.trash.deletePermanently,
      message: t.trash.confirmDeletePermanently,
      confirmLabel: t.trash.deletePermanently,
      cancelLabel: t.common.cancel,
      tone: "danger",
    });
    if (!confirmed) return;
    setBusy(true);
    try {
      await purgeTrashApi({ ids: [song.id] });
      await loadTrash(false);
    } catch (err) {
      if (err instanceof UnauthorizedSessionError) {
        setFeedback({ type: "error", message: t.authPin.sessionExpiredWarning });
      } else {
        setFeedback({ type: "error", message: t.trash.purgeError });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleEmptyNow() {
    if (songs.length === 0) return;
    const confirmed = await openConfirmDialog({
      title: t.trash.emptyNow,
      message: t.trash.confirmEmptyNow,
      confirmLabel: t.trash.emptyNow,
      cancelLabel: t.common.cancel,
      tone: "danger",
    });
    if (!confirmed) return;
    setBusy(true);
    try {
      await purgeTrashApi({ ids: songs.map((s) => s.id) });
      await loadTrash(false);
    } catch (err) {
      if (err instanceof UnauthorizedSessionError) {
        setFeedback({ type: "error", message: t.authPin.sessionExpiredWarning });
      } else {
        setFeedback({ type: "error", message: t.trash.purgeError });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-12">
      <AppHeader active="trash" role={role} onToggleRole={toggleRole} />

      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#111827]">{t.trash.title}</h1>
            <p className="text-sm text-[#4B5563] mt-1">{t.trash.subtitle}</p>
          </div>
          {songs.length > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleEmptyNow()}
              data-testid="trash-empty-now"
              className="min-h-[44px] inline-flex items-center gap-2 rounded-full bg-[#B71C1C] px-4 py-2 text-sm font-bold text-white hover:bg-[#991B1B] disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>{t.trash.emptyNow}</span>
            </button>
          )}
        </div>

        <p className="rounded-xl border border-[#E5E7E6] bg-white px-4 py-2.5 text-xs text-[#4B5563]">
          {t.trash.retentionNotice}
        </p>

        {feedback && (
          <FeedbackBanner
            type={feedback.type}
            message={feedback.message}
            onDismiss={() => setFeedback(null)}
          />
        )}

        {loading && <ListSkeleton count={3} />}

        {!loading && error && (
          <ListErrorState message={error} onRetry={() => void loadTrash(false)} />
        )}

        {!loading && !error && songs.length === 0 && (
          <CollectionEmptyState
            title={t.trash.emptyTitle}
            description={t.trash.emptyDescription}
          />
        )}

        {!loading && !error && songs.length > 0 && (
          <ul className="space-y-3" data-testid="trash-list">
            {songs.map((song) => {
              const days = getDaysRemaining(song.deleteAt);
              return (
                <li
                  key={song.id}
                  className="coral-card p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-[#111827] truncate">
                      {song.title}
                    </p>
                    <p className="text-xs text-[#4B5563] mt-0.5">
                      {t.trash.daysRemaining.replace("{days}", String(days))}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRestore(song)}
                      className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full border border-[#E5E7E6] bg-white px-4 py-2 text-xs font-bold text-[#1F6B4A] hover:bg-[#EAF4EE]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.trash.restore}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDeletePermanently(song)}
                      className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full bg-[#FDECEA] px-4 py-2 text-xs font-bold text-[#B71C1C] hover:bg-[#FAD2CF]"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.trash.deletePermanently}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}

export default function TrashPage() {
  return (
    <ConductorGate>
      <TrashContent />
    </ConductorGate>
  );
}
