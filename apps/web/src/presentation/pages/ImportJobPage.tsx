
import Link from "@/presentation/components/atoms/AppLink";
import { useParams } from "react-router";
import { useRouter } from "@/presentation/hooks/use-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Play } from "lucide-react";
import { useUserRole } from "@/presentation/hooks/use-user-role";
import { useI18n } from "@/i18n/use-i18n";
import {
  type ImportJobRecord,
  getImportJobById,
  saveImportJob,
} from "@/presentation/lib/api-client";
import { ConductorGate } from "@/presentation/components/organisms/ConductorGate";
import { AppHeader } from "@/presentation/components/organisms/AppHeader";

function ImportReviewContent() {
  const { jobId } = useParams<{ jobId: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const [role, toggleRole] = useUserRole();
  const [job, setJob] = useState<ImportJobRecord | null>(null);

  useEffect(() => {
    setJob(getImportJobById(jobId ?? ""));
  }, [jobId]);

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

  function updateSong(songId: string, patch: Partial<ImportJobRecord["songs"][number]>) {
    if (!job) return;
    const next: ImportJobRecord = {
      ...job,
      updatedAt: new Date().toISOString(),
      songs: job.songs.map((s) => (s.id === songId ? { ...s, ...patch } : s)),
    };
    setJob(next);
    saveImportJob(next);
  }

  function updateTrackLabel(songId: string, trackId: string, label: string) {
    if (!job) return;
    const next: ImportJobRecord = {
      ...job,
      updatedAt: new Date().toISOString(),
      songs: job.songs.map((s) =>
        s.id === songId
          ? {
              ...s,
              tracks: s.tracks.map((tr) =>
                tr.id === trackId ? { ...tr, label } : tr
              ),
            }
          : s
      ),
    };
    setJob(next);
    saveImportJob(next);
  }

  function handleStart() {
    if (!job) return;
    saveImportJob({ ...job, status: "running", updatedAt: new Date().toISOString() });
    router.push(`/importar/${job.id}/progresso`);
  }

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-12">
      <AppHeader active="import" role={role} onToggleRole={toggleRole} />

      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/importar"
            className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-bold text-[#1F6B4A] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{t.importFlow.title}</span>
          </Link>

          <button
            type="button"
            onClick={handleStart}
            className="coral-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-sm"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>{t.importFlow.startImport}</span>
          </button>
        </div>

        <h1 className="text-xl font-bold text-[#111827]">
          {t.importFlow.reviewTitle}: {job.folderName}
        </h1>

        <div className="space-y-4">
          {job.songs.map((song) => (
            <div key={song.id} className="coral-card p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="min-h-[44px] inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={song.included}
                    onChange={(e) =>
                      updateSong(song.id, { included: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#1F6B4A]"
                  />
                  <span className="text-xs font-bold text-[#4B5563]">
                    {t.importFlow.includeTrack}
                  </span>
                </label>

                <span className="rounded-full bg-[#EAF4EE] px-2.5 py-0.5 text-[11px] font-bold text-[#1F6B4A]">
                  {song.targetSongId
                    ? t.importFlow.mergeExisting
                    : t.importFlow.createNew}
                </span>
              </div>

              <input
                type="text"
                value={song.title}
                onChange={(e) => updateSong(song.id, { title: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#E5E7E6] bg-white px-3.5 py-2 text-sm font-bold text-[#111827]"
              />

              <ul className="divide-y divide-[#E5E7E6]">
                {song.tracks.map((tr) => (
                  <li
                    key={tr.id}
                    className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-[#111827] truncate">{tr.fileName}</span>
                    {tr.type === "audio" ? (
                      <select
                        value={tr.label}
                        onChange={(e) =>
                          updateTrackLabel(song.id, tr.id, e.target.value)
                        }
                        className="min-h-[36px] rounded-lg border border-[#E5E7E6] bg-white px-2.5 text-xs font-semibold"
                      >
                        <option value="Soprano">Soprano</option>
                        <option value="Alto">Contralto</option>
                        <option value="Tenor">Tenor</option>
                        <option value="Bass">Baixo</option>
                        <option value="Full">Todos</option>
                        <option value="Instrumental">Playback</option>
                      </select>
                    ) : (
                      <span className="font-bold text-[#1F6B4A]">PDF</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

export default function ImportReviewPage() {
  return (
    <ConductorGate>
      <ImportReviewContent />
    </ConductorGate>
  );
}
