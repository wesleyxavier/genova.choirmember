"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ChevronRight, History } from "lucide-react";
import { useUserRole } from "@/client/application/hooks/use-user-role";
import { useI18n } from "@/client/i18n/use-i18n";
import {
  type ImportJobRecord,
  listImportJobs,
} from "@/client/presentation/lib/api-client";
import { CollectionEmptyState } from "@/client/presentation/components/molecules/ListStateView";
import { ConductorGate } from "@/client/presentation/components/organisms/ConductorGate";
import { AppHeader } from "@/client/presentation/components/organisms/AppHeader";

function ImportHistoryContent() {
  const { t } = useI18n();
  const [role, toggleRole] = useUserRole();
  const [jobs, setJobs] = useState<ImportJobRecord[]>([]);

  useEffect(() => {
    setJobs(listImportJobs());
  }, []);

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-12">
      <AppHeader active="import" role={role} onToggleRole={toggleRole} />

      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-6 space-y-5">
        <Link
          href="/importar"
          className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-bold text-[#1F6B4A] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t.importFlow.title}</span>
        </Link>

        <h1 className="text-2xl font-bold text-[#111827]">
          {t.importFlow.historyTitle}
        </h1>

        {jobs.length === 0 ? (
          <CollectionEmptyState
            title={t.importFlow.noHistory}
            description={t.importFlow.subtitle}
          />
        ) : (
          <ul className="space-y-3">
            {jobs.map((job) => (
              <li key={job.id}>
                <Link
                  href={`/importar/${job.id}/progresso`}
                  className="coral-card p-4 flex items-center justify-between gap-3 hover:bg-[#EAF4EE]/30 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <History className="w-5 h-5 text-[#1F6B4A] shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-[#111827] truncate">
                        {job.folderName}
                      </p>
                      <p className="text-xs text-[#4B5563]">
                        {new Date(job.createdAt).toLocaleString()} · {job.songs.length}{" "}
                        música(s)
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#4B5563] shrink-0" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

export default function ImportHistoryPage() {
  return (
    <ConductorGate>
      <ImportHistoryContent />
    </ConductorGate>
  );
}
