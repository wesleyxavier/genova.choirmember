"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FolderUp } from "lucide-react";
import { useUserRole } from "@/client/application/hooks/use-user-role";
import type { Choir, Presentation } from "@/shared/domain/entities/choir";
import {
  UnauthorizedSessionError,
  fetchChoir,
  fetchPresentations,
  fetchSongs,
  savePresentationApi,
  saveSongApi,
  softDeleteSongApi,
  uploadSongFileApi,
} from "@/client/presentation/lib/api-client";
import { convertAudioToOpusInBrowser } from "@/client/presentation/lib/audio-opus.client";
import { createLocalImportJob } from "@/client/presentation/lib/import-job.client";
import type { AudioLabel, FileType } from "@/shared/domain/constants/choir.constants";
import type { Song } from "@/shared/domain/entities/choir";
import {
  parseToStandardHierarchy,
  type FolderImportEntry,
  type StandardHierarchyTree,
} from "@/shared/domain/services/folder-hierarchy-parser.service";
import { useI18n } from "@/client/i18n/use-i18n";
import { EmptyState } from "../molecules/EmptyState";
import { FeedbackBanner } from "../molecules/FeedbackBanner";
import { FolderHierarchyOrganizerModal } from "../molecules/FolderHierarchyOrganizerModal";
import type { ClassifiedUploadFile } from "../molecules/SongDropZone";
import { ManageAccordion } from "./ManageAccordion";
import { ManagePresentationForm } from "./ManagePresentationForm";
import { ManageSongForm } from "./ManageSongForm";
import { AppHeader } from "./AppHeader";
import { ThemeOrganizerSection } from "./ThemeOrganizerSection";

type ManageTab = "songs" | "import" | "presentations";

interface ManageData {
  choir: Choir;
  presentations: Presentation[];
  allSongs: Song[];
}

const STANDALONE_PRESENTATION_NAME = "Acervo Geral";
const DEFAULT_PRESENTATION_NAME = "Repertório Geral";

async function uploadQueuedFile(songId: string, item: ClassifiedUploadFile): Promise<void> {
  if (item.type === "pdf") {
    await uploadSongFileApi({
      songId,
      content: item.file,
      fileName: item.file.name,
      type: "pdf",
      label: "PDF",
      replace: "same-name",
    });
    return;
  }
  const converted = await convertAudioToOpusInBrowser(item.file, item.label);
  await uploadSongFileApi({
    durationSec: converted.durationSec,
    songId,
    content: new Blob([converted.blob], { type: converted.mimeType }),
    fileName: converted.fileName,
    type: "audio",
    label: item.label,
  });
}

export function ManageScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const [role, toggleRole] = useUserRole();
  const [data, setData] = useState<ManageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ManageTab>("songs");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [presName, setPresName] = useState("");
  const [selectedSongId, setSelectedSongId] = useState<string | null>(null);
  const [isNewSong, setIsNewSong] = useState(true);
  const [songTitle, setSongTitle] = useState("");
  const [songNote, setSongNote] = useState("");
  const [songPresId, setSongPresId] = useState("");
  const [queuedFiles, setQueuedFiles] = useState<ClassifiedUploadFile[]>([]);

  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingImportTree, setPendingImportTree] =
    useState<StandardHierarchyTree | null>(null);
  const [importingFolder, setImportingFolder] = useState(false);

  const reload = useCallback(async () => {
    const [choirRes, presRes, songsRes] = await Promise.all([
      fetchChoir(),
      fetchPresentations(),
      fetchSongs(),
    ]);
    setData({
      choir: choirRes.choir,
      presentations: presRes.presentations,
      allSongs: songsRes.songs,
    });
    setSongPresId((prev) => prev || presRes.presentations[0]?.id || "");
  }, []);

  useEffect(() => {
    reload()
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [reload]);

  const selectedSong =
    !isNewSong && selectedSongId
      ? data?.allSongs.find((s) => s.id === selectedSongId) ?? null
      : null;

  function handleSelectSong(song: Song) {
    setSelectedSongId(song.id);
    setIsNewSong(false);
    setSongTitle(song.title);
    setSongNote(song.note ?? "");
    setSongPresId(song.presentationId);
    setQueuedFiles([]);
    setFeedback(null);
  }

  function handleNewSong() {
    setSelectedSongId(null);
    setIsNewSong(true);
    setSongTitle("");
    setSongNote("");
    setSongPresId(data?.presentations[0]?.id ?? "");
    setQueuedFiles([]);
    setFeedback(null);
  }

  function errorMessage(err: unknown, fallback: string): string {
    return err instanceof UnauthorizedSessionError ? t.authPin.sessionExpiredWarning : fallback;
  }

  async function handleCreatePresentation(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    try {
      const created = await savePresentationApi({
        name: presName,
        order: data.presentations.length + 1,
      });
      setPresName("");
      setSongPresId((prev) => prev || created.id);
      setFeedback({ type: "success", message: t.manage.feedbackPresentationSaved });
      await reload();
    } catch (err) {
      setFeedback({ type: "error", message: errorMessage(err, t.manage.feedbackError) });
    }
  }

  function deriveSongTitleFromFileName(fileName: string): string {
    return fileName.replace(/\.[^/.]+$/, "").trim() || "Untitled";
  }

  async function handleSaveSong(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    let saved: Song;
    try {
      let presentationId =
        selectedSong?.presentationId || songPresId || data.presentations[0]?.id || "";
      if (!selectedSong && !presentationId) {
        // This screen lists songs by presentation, so a new song needs one.
        presentationId = (await savePresentationApi({ name: DEFAULT_PRESENTATION_NAME })).id;
        setSongPresId(presentationId);
      }

      saved = await saveSongApi({
        id: selectedSong?.id,
        presentationId,
        title: songTitle,
        note: songNote || null,
        ...(selectedSong ? {} : { published: true, status: "ativa" as const }),
      });
    } catch (err) {
      setFeedback({ type: "error", message: errorMessage(err, t.manage.feedbackError) });
      return;
    }

    // Files that fail stay queued on the saved song, so the conductor can try again.
    const remaining = [...queuedFiles];
    try {
      while (remaining.length > 0) {
        await uploadQueuedFile(saved.id, remaining[0]);
        remaining.shift();
      }
    } catch (err) {
      setSelectedSongId(saved.id);
      setIsNewSong(false);
      setQueuedFiles(remaining);
      setFeedback({ type: "error", message: errorMessage(err, t.library.uploadError) });
      await reload().catch(() => undefined);
      return;
    }

    setQueuedFiles([]);
    if (selectedSong) {
      setSelectedSongId(saved.id);
      setIsNewSong(false);
    } else {
      setSongTitle("");
      setSongNote("");
      setSelectedSongId(null);
      setIsNewSong(true);
    }
    setFeedback({ type: "success", message: t.manage.feedbackSongSaved });
    await reload().catch(() => undefined);
  }

  async function uploadClassifiedFiles(songId: string, files: ClassifiedUploadFile[]) {
    try {
      for (const item of files) {
        await uploadQueuedFile(songId, item);
      }
      setFeedback({ type: "success", message: t.manage.feedbackFileUploaded });
    } catch (err) {
      setFeedback({ type: "error", message: errorMessage(err, t.library.uploadError) });
    }
    await reload().catch(() => undefined);
  }

  async function handleUploadFile(
    type: FileType,
    label: "PDF" | AudioLabel,
    file: File | undefined
  ) {
    if (!file) return;
    await handleFilesSelected([{ file, type, label }]);
  }

  async function handleFilesSelected(files: ClassifiedUploadFile[]) {
    if (files.length === 0) return;
    if (isNewSong || !selectedSong) {
      setQueuedFiles((prev) => [...prev, ...files]);
      if (!songTitle.trim()) {
        setSongTitle(deriveSongTitleFromFileName(files[0].file.name));
      }
      return;
    }
    await uploadClassifiedFiles(selectedSong.id, files);
  }

  async function handleDeleteSong(songId: string) {
    try {
      await softDeleteSongApi(songId);
      if (selectedSongId === songId) {
        handleNewSong();
      }
      setFeedback({ type: "success", message: t.manage.feedbackSongDeleted });
      await reload();
    } catch (err) {
      setFeedback({ type: "error", message: errorMessage(err, t.manage.feedbackError) });
    }
  }

  async function handleCopyLink(songId: string) {
    if (typeof window === "undefined") return;
    await navigator.clipboard?.writeText(
      `${window.location.origin}/repertorio?musica=${songId}`
    );
    setFeedback({ type: "success", message: t.manage.songLinkCopied });
  }

  function handleFolderInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    const firstPath = files[0]?.webkitRelativePath || files[0]?.name || "";
    const rootName = firstPath.includes("/")
      ? firstPath.split("/")[0]
      : "imported_folder";

    const entries: FolderImportEntry[] = files.map((file) => ({
      relativePath: file.webkitRelativePath || file.name,
      fileName: file.name,
      sizeBytes: file.size,
      file,
    }));

    const parsed = parseToStandardHierarchy(rootName, entries);
    setPendingImportTree(parsed);
    e.target.value = "";
  }

  async function handleConfirmFolderImport(tree: StandardHierarchyTree) {
    setImportingFolder(true);
    try {
      const jobId = await createLocalImportJob(tree, {
        status: "running",
        presentationName:
          tree.mode === "theme" ? tree.rootFolderName : STANDALONE_PRESENTATION_NAME,
      });
      router.push(`/importar/${jobId}/progresso`);
    } catch {
      setFeedback({ type: "error", message: t.importFlow.stagingError });
      setImportingFolder(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-20 md:pb-10">
      <AppHeader
        active="manage"
        role={role}
        onToggleRole={toggleRole}
      />

      <main className="max-w-6xl mx-auto px-4 md:px-8 py-6 space-y-5">
        <h1 className="font-serif-hero text-2xl font-bold text-[#111827]">
          {t.manage.title}
        </h1>

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 coral-card h-72 animate-pulse" />
            <div className="lg:col-span-7 coral-card h-72 animate-pulse" />
          </div>
        ) : role !== "conductor" ? (
          <EmptyState
            title={t.manage.conductorOnly}
            description={t.manage.conductorOnlyDescription}
          />
        ) : (
          <>
            {feedback && (
              <FeedbackBanner
                type={feedback.type}
                message={feedback.message}
                onDismiss={() => setFeedback(null)}
              />
            )}

            <div
              role="tablist"
              aria-label={t.manage.title}
              className="flex flex-wrap items-center gap-2"
            >
              {(
                [
                  { id: "songs", label: t.manage.tabSongs },
                  { id: "import", label: t.manage.tabImport },
                  { id: "presentations", label: t.manage.tabPresentations },
                ] as const
              ).map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    data-testid={`manage-tab-${tab.id}`}
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-4 py-2 rounded-full text-xs font-bold transition-colors ${
                      isActive
                        ? "bg-[#1F6B4A] text-white"
                        : "bg-[#EEF0EF] text-[#111827] hover:bg-[#E5E7E6]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {activeTab === "songs" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <ManageAccordion
                  presentations={data?.presentations ?? []}
                  songs={data?.allSongs ?? []}
                  selectedSongId={selectedSongId}
                  isNewSong={isNewSong}
                  onSelectSong={handleSelectSong}
                  onNewSong={handleNewSong}
                  onDeleteSong={handleDeleteSong}
                />

                <ManageSongForm
                  selectedSong={selectedSong}
                  isNewSong={isNewSong}
                  presentations={data?.presentations ?? []}
                  title={songTitle}
                  presentationId={songPresId}
                  note={songNote}
                  queuedFiles={queuedFiles}
                  onTitleChange={setSongTitle}
                  onPresentationChange={setSongPresId}
                  onNoteChange={setSongNote}
                  onSubmit={handleSaveSong}
                  onCancel={() =>
                    selectedSong ? handleSelectSong(selectedSong) : handleNewSong()
                  }
                  onCopyLink={handleCopyLink}
                  onUploadFile={handleUploadFile}
                  onFilesSelected={handleFilesSelected}
                  onRemoveQueuedFile={(index) =>
                    setQueuedFiles((prev) => prev.filter((_, i) => i !== index))
                  }
                  onDeleteSong={handleDeleteSong}
                />
              </div>
            )}

            {activeTab === "import" && (
              <section className="coral-card p-6 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#EAF4EE] flex items-center justify-center shrink-0">
                    <FolderUp className="w-5 h-5 text-[#1F6B4A]" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="font-serif-hero text-lg font-bold text-[#111827]">
                      {t.manage.importSectionTitle}
                    </h2>
                    <p className="text-sm text-[#4B5563]">
                      {t.manage.importSectionDescription}
                    </p>
                  </div>
                </div>

                <div>
                  <input
                    ref={folderInputRef}
                    type="file"
                    multiple
                    data-testid="folder-import-input"
                    onChange={handleFolderInputChange}
                    className="hidden"
                    {...({ webkitdirectory: "", directory: "" } as React.InputHTMLAttributes<HTMLInputElement>)}
                  />
                  <button
                    type="button"
                    onClick={() => folderInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1F6B4A] text-white text-xs font-bold hover:brightness-110 transition"
                  >
                    <FolderUp className="w-4 h-4" />
                    {t.folderImport.selectFolderButton}
                  </button>
                </div>
              </section>
            )}

            {activeTab === "presentations" && (
              <div className="space-y-6">
                <ManagePresentationForm
                  name={presName}
                  onNameChange={setPresName}
                  onSubmit={handleCreatePresentation}
                />

                <ThemeOrganizerSection
                  presentations={data?.presentations ?? []}
                  songs={data?.allSongs ?? []}
                  onSaved={async () => {
                    await reload();
                  }}
                  onFeedback={setFeedback}
                  onPullNewSong={() => {
                    handleNewSong();
                    setActiveTab("songs");
                  }}
                />
              </div>
            )}
          </>
        )}
      </main>

      {pendingImportTree && (
        <FolderHierarchyOrganizerModal
          initialTree={pendingImportTree}
          importing={importingFolder}
          onConfirm={handleConfirmFolderImport}
          onClose={() => setPendingImportTree(null)}
        />
      )}

    </div>
  );
}
