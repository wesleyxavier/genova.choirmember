"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { useUserRole } from "@/application/hooks/use-user-role";
import type { AudioLabel } from "@/domain/constants/choir.constants";
import type { SongFile } from "@/domain/entities/song-file";
import { useI18n } from "@/i18n/use-i18n";
import {
  type ImportJobRecord,
  UnauthorizedSessionError,
  getImportJobById,
  saveImportJob,
  saveSongApi,
} from "@/presentation/lib/api-client";
import { ConductorGate } from "@/presentation/components/organisms/ConductorGate";
import { ScreenHeader } from "@/presentation/components/organisms/ScreenHeader";

function ImportProgressContent() {
  const { jobId } = useParams<{ jobId: string }>();
  const { t } = useI18n();
  const [role, toggleRole] = useUserRole();
  const [job, setJob] = useState<ImportJobRecord | null>(null);
  const [running, setRunning] = useState(false);
  const startedJobIdRef = useRef<string | null>(null);

  const runImport = useCallback(async (initial: ImportJobRecord) => {
    setRunning(true);
    let current: ImportJobRecord = {
      ...initial,
      status: "running",
      errors: [],
    };
    setJob(current);

    for (const songDraft of current.songs) {
      if (!songDraft.included) continue;
      const pendingTracks = songDraft.tracks.filter(
        (tr) => tr.included && tr.status !== "done"
      );
      if (pendingTracks.length === 0 && songDraft.targetSongId) continue;

      try {
        const files: SongFile[] = songDraft.tracks
          .filter((tr) => tr.included)
          .map((tr) => ({
            id: tr.id,
            songId: songDraft.targetSongId || "",
            type: tr.type,
            label: (tr.type === "pdf" ? "PDF" : tr.label) as "PDF" | AudioLabel,
            fileName: tr.fileName,
            storageKey: tr.storageKey || tr.fileName,
            mimeType: tr.type === "pdf" ? "application/pdf" : "audio/ogg",
            sizeBytes: tr.sizeBytes,
            active: true,
            uploadedAt: new Date().toISOString(),
            source: {
              provider: current.source,
              path: tr.storageKey,
            },
          }));

        await saveSongApi({
          id: songDraft.targetSongId,
          title: songDraft.title,
          published: true,
          status: "ativa",
          files,
        });

        current = {
          ...current,
          updatedAt: new Date().toISOString(),
          songs: current.songs.map((s) =>
            s.id === songDraft.id
              ? {
                  ...s,
                  tracks: s.tracks.map((tr) => ({ ...tr, status: "done" })),
                }
              : s
          ),
        };
      } catch (err) {
        const msg =
          err instanceof UnauthorizedSessionError
            ? t.authPin.sessionExpiredWarning
            : `${songDraft.title}: ${t.manage.feedbackError}`;
        current = {
          ...current,
          updatedAt: new Date().toISOString(),
          errors: [...current.errors, msg],
          songs: current.songs.map((s) =>
            s.id === songDraft.id
              ? {
                  ...s,
                  tracks: s.tracks.map((tr) =>
                    tr.status === "done" ? tr : { ...tr, status: "error" }
                  ),
                }
              : s
          ),
        };
      }
      saveImportJob(current);
      setJob(current);
    }

    const finalJob: ImportJobRecord = {
      ...current,
      status: current.errors.length > 0 ? "partial_error" : "completed",
      updatedAt: new Date().toISOString(),
    };
    saveImportJob(finalJob);
    setJob(finalJob);
    setRunning(false);
  }, [t.authPin.sessionExpiredWarning, t.manage.feedbackError]);

  useEffect(() => {
    const loaded = getImportJobById(jobId);
    if (!loaded) return;
    setJob(loaded);
    if (
      (loaded.status === "running" || loaded.status === "review") &&
      startedJobIdRef.current !== loaded.id
    ) {
      startedJobIdRef.current = loaded.id;
      void runImport(loaded);
    }
  }, [jobId, runImport]);

  if (!job) {
    return (
      <div className="min-h-screen bg-[#F6F7F6]">
        <ScreenHeader active="import" role={role} onToggleRole={toggleRole} />
        <main className="mx-auto max-w-3xl px-4 py-8">
          <div className="coral-card p-6 text-center space-y-3">
            <p className="font-bold text-[#111827]">{t.states.notFoundTitle}</p>
            <Link href="/importar" className="coral-btn-primary inline-flex px-5 py-2 text-sm">
              {t.importFlow.title}
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const totalTracks = job.songs
    .filter((s) => s.included)
    .reduce((sum, s) => sum + s.tracks.filter((tr) => tr.included).length, 0);
  const doneTracks = job.songs
    .filter((s) => s.included)
    .reduce(
      (sum, s) =>
        sum + s.tracks.filter((tr) => tr.included && tr.status === "done").length,
      0
    );
  const pct = totalTracks > 0 ? Math.round((doneTracks / totalTracks) * 100) : 100;

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-12">
      <ScreenHeader active="import" role={role} onToggleRole={toggleRole} />

      <main className="mx-auto max-w-3xl px-4 sm:px-6 py-6 space-y-5">
        <div className="coral-card p-6 space-y-4">
          <h1 className="text-xl font-bold text-[#111827]">
            {job.status === "completed"
              ? t.importFlow.completedTitle
              : t.importFlow.progressTitle}
          </h1>

          <p className="text-xs font-semibold text-[#4B5563]">
            {t.importFlow.filesProcessed
              .replace("{done}", String(doneTracks))
              .replace("{total}", String(totalTracks))}
          </p>

          <div className="h-2.5 rounded-full bg-[#EEF0EF] overflow-hidden">
            <div
              className="h-full bg-[#1F6B4A] rounded-full transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>

          {job.errors.length > 0 && (
            <div className="rounded-xl border border-[#B71C1C]/30 bg-[#FDECEA] p-3 text-xs text-[#B71C1C] space-y-1">
              {job.errors.map((err, idx) => (
                <p key={idx}>{err}</p>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-2">
            {job.status === "partial_error" && !running && (
              <button
                type="button"
                onClick={() => void runImport(job)}
                className="coral-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span>{t.importFlow.resumeImport}</span>
              </button>
            )}

            <Link
              href="/biblioteca"
              className="coral-btn-primary inline-flex items-center px-5 py-2 text-sm"
            >
              {t.library.backToLibrary}
            </Link>
            <Link
              href="/importar/historico"
              className="coral-pill-btn inline-flex items-center px-4 py-2 text-sm"
            >
              {t.importFlow.history}
            </Link>
          </div>
        </div>

        <ul className="coral-card divide-y divide-[#E5E7E6]">
          {job.songs
            .filter((s) => s.included)
            .map((song) => {
              const hasErr = song.tracks.some((tr) => tr.status === "error");
              const allDone = song.tracks.every((tr) => tr.status === "done");
              return (
                <li
                  key={song.id}
                  className="px-4 py-3 flex items-center justify-between gap-2 text-sm"
                >
                  <span className="font-semibold text-[#111827]">{song.title}</span>
                  {allDone ? (
                    <CheckCircle2 className="w-4 h-4 text-[#1F6B4A]" aria-hidden="true" />
                  ) : hasErr ? (
                    <XCircle className="w-4 h-4 text-[#B71C1C]" aria-hidden="true" />
                  ) : (
                    <span className="text-xs text-[#4B5563]">...</span>
                  )}
                </li>
              );
            })}
        </ul>
      </main>
    </div>
  );
}

export default function ImportProgressPage() {
  return (
    <ConductorGate>
      <ImportProgressContent />
    </ConductorGate>
  );
}
