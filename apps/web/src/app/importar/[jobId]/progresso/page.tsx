"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { useUserRole } from "@/client/application/hooks/use-user-role";
import { useI18n } from "@/client/i18n/use-i18n";
import { type ImportJobRecord, getImportJobById } from "@/client/presentation/lib/api-client";
import { runImportJob } from "@/client/presentation/lib/import-job.client";
import { ImportSongProgressList } from "@/client/presentation/components/molecules/ImportSongProgressList";
import { ConductorGate } from "@/client/presentation/components/organisms/ConductorGate";
import { AppHeader } from "@/client/presentation/components/organisms/AppHeader";

function ImportProgressContent() {
  const { jobId } = useParams<{ jobId: string }>();
  const { t } = useI18n();
  const [role, toggleRole] = useUserRole();
  const [job, setJob] = useState<ImportJobRecord | null>(null);
  const [running, setRunning] = useState(false);
  const [missingFiles, setMissingFiles] = useState(false);
  const startedJobIdRef = useRef<string | null>(null);

  const runImport = useCallback(async (initial: ImportJobRecord) => {
    setRunning(true);
    setMissingFiles(false);
    try {
      const result = await runImportJob(initial, setJob);
      setMissingFiles(result.missingFiles);
    } finally {
      setRunning(false);
    }
  }, []);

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
        <AppHeader active="import" role={role} onToggleRole={toggleRole} />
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

  const tracks = job.songs
    .filter((s) => s.included)
    .flatMap((s) => s.tracks.filter((tr) => tr.included));
  const doneTracks = tracks.filter((tr) => tr.status === "done").length;
  const pct = tracks.length > 0 ? Math.round((doneTracks / tracks.length) * 100) : 100;
  const title =
    job.status === "completed"
      ? t.importFlow.completedTitle
      : job.status === "partial_error" && !running
        ? t.importFlow.partialErrorTitle
        : t.importFlow.progressTitle;

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-12">
      <AppHeader active="import" role={role} onToggleRole={toggleRole} />

      <main className="mx-auto max-w-3xl px-4 sm:px-6 py-6 space-y-5">
        <div className="coral-card p-6 space-y-4">
          <h1 data-testid="import-progress-title" className="text-xl font-bold text-[#111827]">
            {title}
          </h1>

          <p className="text-xs font-semibold text-[#4B5563]">
            {t.importFlow.filesProcessed
              .replace("{done}", String(doneTracks))
              .replace("{total}", String(tracks.length))}
          </p>

          <div className="h-2.5 rounded-full bg-[#EEF0EF] overflow-hidden">
            <div
              className="h-full bg-[#1F6B4A] rounded-full transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>

          {missingFiles && (
            <div
              role="alert"
              className="rounded-xl border border-[#B71C1C]/30 bg-[#FDECEA] p-3 text-xs text-[#B71C1C] space-y-2"
            >
              <p>{t.importFlow.missingFiles}</p>
              <Link href="/importar" className="inline-flex min-h-[44px] items-center font-bold underline">
                {t.importFlow.pickAgain}
              </Link>
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-2">
            {job.status === "partial_error" && !running && (
              <button
                type="button"
                data-testid="import-retry"
                onClick={() => void runImport(job)}
                className="coral-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span>{t.importFlow.retry}</span>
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

        <ImportSongProgressList songs={job.songs} />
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
