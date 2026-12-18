"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FolderOpen, History } from "lucide-react";
import { useUserRole } from "@/client/application/hooks/use-user-role";
import {
  type FolderImportEntry,
  parseToStandardHierarchy,
} from "@/shared/domain/services/folder-hierarchy-parser.service";
import { useI18n } from "@/client/i18n/use-i18n";
import { createLocalImportJob } from "@/client/presentation/lib/import-job.client";
import { ConductorGate } from "@/client/presentation/components/organisms/ConductorGate";
import { AppHeader } from "@/client/presentation/components/organisms/AppHeader";

function ImportHubContent() {
  const { t } = useI18n();
  const router = useRouter();
  const [role, toggleRole] = useUserRole();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLocalFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    setError(null);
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

      const firstPath = entries[0]?.relativePath ?? "";
      const rootName = firstPath.includes("/") ? firstPath.split("/")[0] : "local";
      const jobId = await createLocalImportJob(parseToStandardHierarchy(rootName, entries), {
        status: "review",
      });
      router.push(`/importar/${jobId}`);
    } catch {
      setError(t.importFlow.stagingError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-12">
      <AppHeader active="import" role={role} onToggleRole={toggleRole} />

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

        {error && (
          <p role="alert" className="text-sm font-semibold text-[#B71C1C]">
            {error}
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 sm:max-w-sm">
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
