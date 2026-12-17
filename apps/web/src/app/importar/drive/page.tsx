"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { ArrowLeft, ChevronRight, Folder, Music } from "lucide-react";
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
import {
  CollectionEmptyState,
  ListErrorState,
  ListSkeleton,
} from "@/presentation/components/molecules/ListStateView";
import { ConductorGate } from "@/presentation/components/organisms/ConductorGate";
import { ScreenHeader } from "@/presentation/components/organisms/ScreenHeader";

interface StorageItem {
  name: string;
  path: string;
  isFolder: boolean;
}

function stripNumericPrefix(name: string): string {
  return name.replace(/^\d+\s*[-–._]\s*/, "").trim() || name;
}

function DriveBrowserInner() {
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const provider =
    (searchParams.get("provider") as "google-drive" | "dropbox") ||
    "google-drive";
  const [role, toggleRole] = useUserRole();

  const [currentPath, setCurrentPath] = useState("");
  const [items, setItems] = useState<StorageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadFolder = useCallback(
    async (path: string) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/storage/list?provider=${encodeURIComponent(provider)}&path=${encodeURIComponent(path)}`,
          { cache: "no-store" }
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {
          entries?: { name: string; path?: string; isFolder?: boolean; type?: string }[];
          items?: { name: string; path?: string; isFolder?: boolean; type?: string }[];
        };
        const raw = data.entries ?? data.items ?? [];
        const mapped: StorageItem[] = raw
          .filter((item) => !/^apresenta[cç][oõ]es$/i.test(item.name))
          .map((item) => ({
            name: item.name,
            path: item.path || (path ? `${path}/${item.name}` : item.name),
            isFolder: Boolean(item.isFolder || item.type === "folder"),
          }));
        setItems(mapped);
      } catch {
        setError(t.states.errorDescription);
      } finally {
        setLoading(false);
      }
    },
    [provider, t.states.errorDescription]
  );

  useEffect(() => {
    void loadFolder(currentPath);
  }, [loadFolder, currentPath]);

  async function handleSelectCurrentFolder() {
    const entries: FolderImportEntry[] = items
      .filter((i) => !i.isFolder)
      .map((i) => ({
        relativePath: `${currentPath || "Drive"}/${i.name}`,
        fileName: i.name,
        storageKey: i.path,
      }));

    if (entries.length === 0) {
      setError(t.importFlow.emptyFolder);
      return;
    }

    const parsed = parseToStandardHierarchy(
      currentPath.split("/").pop() || provider,
      entries
    );
    const { songs: existing } = await fetchSongs().catch(() => ({ songs: [] }));
    const existingMap = new Map(
      existing.map((s) => [normalizeSearchText(s.title), s.id])
    );

    const jobId = `job-${Date.now()}`;
    const job: ImportJobRecord = {
      id: jobId,
      source: provider,
      folderPath: currentPath || "/",
      folderName: currentPath.split("/").pop() || provider,
      status: "review",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      errors: [],
      songs: parsed.songs.map((s, idx) => {
        const cleanTitle = stripNumericPrefix(s.title);
        return {
          id: `draft-song-${idx}`,
          title: cleanTitle,
          included: true,
          targetSongId: existingMap.get(normalizeSearchText(cleanTitle)),
          tracks: [
            ...(s.pdfs ?? []).map((p, pIdx) => ({
              id: `pdf-${idx}-${pIdx}`,
              fileName: p.fileName,
              label: "PDF",
              type: "pdf" as const,
              sizeBytes: p.sizeBytes,
              storageKey: p.storageKey || p.originalPath,
              included: true,
              status: "pending" as const,
            })),
            ...s.tracks.map((tr, tIdx) => ({
              id: `tr-${idx}-${tIdx}`,
              fileName: tr.originalFileName,
              label: tr.label,
              type: "audio" as const,
              sizeBytes: tr.sizeBytes,
              storageKey: tr.storageKey || tr.originalPath,
              included: true,
              status: "pending" as const,
            })),
          ],
        };
      }),
    };

    saveImportJob(job);
    router.push(`/importar/${jobId}`);
  }

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-12">
      <ScreenHeader active="import" role={role} onToggleRole={toggleRole} />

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
            onClick={() => void handleSelectCurrentFolder()}
            className="coral-btn-primary px-5 py-2 text-sm"
          >
            {t.manage.folderSelectCurrent}
          </button>
        </div>

        <p className="text-xs text-[#4B5563]">
          {t.importFlow.ignoredPresentationsFolder}
        </p>

        {currentPath && (
          <button
            type="button"
            onClick={() =>
              setCurrentPath(currentPath.split("/").slice(0, -1).join("/"))
            }
            className="coral-pill-btn px-4 py-1.5 text-xs"
          >
            ← {t.manage.folderBack}
          </button>
        )}

        {loading && <ListSkeleton count={3} />}

        {!loading && error && (
          <ListErrorState message={error} onRetry={() => void loadFolder(currentPath)} />
        )}

        {!loading && !error && items.length === 0 && (
          <CollectionEmptyState
            title={t.importFlow.emptyFolder}
            description={t.importFlow.selectFolderHint}
          />
        )}

        {!loading && !error && items.length > 0 && (
          <ul className="coral-card divide-y divide-[#E5E7E6]">
            {items.map((item) => (
              <li key={item.path}>
                {item.isFolder ? (
                  <button
                    type="button"
                    onClick={() => setCurrentPath(item.path)}
                    className="min-h-[48px] w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-[#EEF0EF]"
                  >
                    <span className="flex items-center gap-2.5 text-sm font-semibold text-[#111827]">
                      <Folder className="w-4 h-4 text-[#1F6B4A]" aria-hidden="true" />
                      <span>{item.name}</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#4B5563]" aria-hidden="true" />
                  </button>
                ) : (
                  <div className="min-h-[44px] px-4 py-2.5 flex items-center gap-2.5 text-sm text-[#4B5563]">
                    <Music className="w-4 h-4 text-[#1F6B4A]" aria-hidden="true" />
                    <span>{item.name}</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

export default function ImportDrivePage() {
  return (
    <ConductorGate>
      <Suspense fallback={<div className="p-8 text-sm">Carregando...</div>}>
        <DriveBrowserInner />
      </Suspense>
    </ConductorGate>
  );
}
