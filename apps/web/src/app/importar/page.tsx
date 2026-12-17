"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Cloud, FolderOpen, History } from "lucide-react";
import { useUserRole } from "@/application/hooks/use-user-role";
import {
  type FolderImportEntry,
  parseToStandardHierarchy,
} from "@/domain/services/folder-hierarchy-parser.service";
import { normalizeSearchText } from "@/domain/services/song.service";
import { useI18n } from "@/i18n/use-i18n";
import {
  type ImportJobRecord,
  fetchSongs,
  saveImportJob,
} from "@/presentation/lib/api-client";
import { ConductorGate } from "@/presentation/components/organisms/ConductorGate";
import { ScreenHeader } from "@/presentation/components/organisms/ScreenHeader";

function stripNumericPrefix(name: string): string {
  return name.replace(/^\d+\s*[-–._]\s*/, "").trim() || name;
}

function ImportHubContent() {
  const { t } = useI18n();
  const router = useRouter();
  const [role, toggleRole] = useUserRole();
  const [busy, setBusy] = useState(false);

  async function handleLocalFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    try {
      const entries: FolderImportEntry[] = Array.from(files)
        .filter((f) => {
          const p = f.webkitRelativePath || f.name;
          return !/(^|\/)apresenta[cç][oõ]es(\/|$)/i.test(p);
        })
        .map((f) => ({
          relativePath: f.webkitRelativePath || f.name,
          fileName: f.name,
          sizeBytes: f.size,
          file: f,
        }));

      const firstPath = entries[0]?.relativePath || "local";
      const rootName = firstPath.includes("/") ? firstPath.split("/")[0] : "Pasta local";
      const parsed = parseToStandardHierarchy(rootName, entries);
      const { songs: existing } = await fetchSongs().catch(() => ({
        songs: [],
      }));
      const existingMap = new Map(
        existing.map((s) => [normalizeSearchText(s.title), s.id])
      );

      const jobId = `job-${Date.now()}`;
      const job: ImportJobRecord = {
        id: jobId,
        source: "local",
        folderPath: parsed.rootFolderName || "local",
        folderName: parsed.rootFolderName || "Pasta local",
        status: "review",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        errors: [],
        songs: parsed.songs.map((s, idx) => {
          const cleanTitle = stripNumericPrefix(s.title);
          const matchId = existingMap.get(normalizeSearchText(cleanTitle));
          return {
            id: `draft-song-${idx}`,
            title: cleanTitle,
            included: true,
            targetSongId: matchId,
            tracks: [
              ...(s.pdfs ?? []).map((p, pIdx) => ({
                id: `pdf-${idx}-${pIdx}`,
                fileName: p.fileName,
                label: "PDF",
                type: "pdf" as const,
                sizeBytes: p.sizeBytes,
                storageKey: p.originalPath,
                included: true,
                status: "pending" as const,
              })),
              ...s.tracks.map((tr, tIdx) => ({
                id: `tr-${idx}-${tIdx}`,
                fileName: tr.originalFileName,
                label: tr.label,
                type: "audio" as const,
                sizeBytes: tr.sizeBytes,
                storageKey: tr.originalPath,
                included: true,
                status: "pending" as const,
              })),
            ],
          };
        }),
      };

      saveImportJob(job);
      router.push(`/importar/${jobId}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-12">
      <ScreenHeader active="import" role={role} onToggleRole={toggleRole} />

      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#111827]">
              {t.importFlow.title}
            </h1>
            <p className="text-sm text-[#4B5563] mt-0.5">
              {t.importFlow.subtitle}
            </p>
          </div>
          <Link
            href="/importar/historico"
            className="coral-pill-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs"
          >
            <History className="w-4 h-4 text-[#1F6B4A]" aria-hidden="true" />
            <span>{t.importFlow.history}</span>
          </Link>
        </div>

        <p className="text-sm font-semibold text-[#4B5563]">
          {t.importFlow.chooseSource}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link
            href="/importar/drive?provider=google-drive"
            className="coral-card p-5 space-y-3 hover:border-[#1F6B4A] transition-colors"
          >
            <div className="w-10 h-10 rounded-full bg-[#EAF4EE] text-[#1F6B4A] flex items-center justify-center">
              <Cloud className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-bold text-base text-[#111827]">
                {t.importFlow.sourceDrive}
              </h2>
              <p className="text-xs text-[#4B5563] mt-0.5">
                {t.importFlow.browseDrive}
              </p>
            </div>
          </Link>

          <Link
            href="/importar/drive?provider=dropbox"
            className="coral-card p-5 space-y-3 hover:border-[#1F6B4A] transition-colors"
          >
            <div className="w-10 h-10 rounded-full bg-[#EAF4EE] text-[#1F6B4A] flex items-center justify-center">
              <Cloud className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-bold text-base text-[#111827]">
                {t.importFlow.sourceDropbox}
              </h2>
              <p className="text-xs text-[#4B5563] mt-0.5">
                {t.importFlow.browseDrive}
              </p>
            </div>
          </Link>

          <label className="coral-card p-5 space-y-3 hover:border-[#1F6B4A] transition-colors cursor-pointer">
            <div className="w-10 h-10 rounded-full bg-[#EAF4EE] text-[#1F6B4A] flex items-center justify-center">
              <FolderOpen className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-bold text-base text-[#111827]">
                {t.importFlow.sourceLocal}
              </h2>
              <p className="text-xs text-[#4B5563] mt-0.5">
                {busy ? t.common.loading : t.importFlow.selectFolderHint}
              </p>
            </div>
            <input
              type="file"
              multiple
              webkitdirectory=""
              className="hidden"
              onChange={(e) => void handleLocalFiles(e.target.files)}
            />
          </label>
        </div>
      </main>
    </div>
  );
}

export default function ImportPage() {
  return (
    <ConductorGate>
      <ImportHubContent />
    </ConductorGate>
  );
}
