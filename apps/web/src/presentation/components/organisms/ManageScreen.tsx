"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { FolderUp } from "lucide-react";
import { useStorageProviders } from "@/application/hooks/use-storage-providers";
import { useUserRole } from "@/application/hooks/use-user-role";
import type { HomeDataDto } from "@/application/use-cases/home/load-home.usecase";
import {
  deleteSongPermanentlyUseCase,
  fileStorage,
  importFolderUseCase,
  loadHomeUseCase,
  savePresentationUseCase,
  saveSongUseCase,
  uploadFileUseCase,
} from "@/di/container";
import type { AudioLabel, FileType } from "@/domain/constants/choir.constants";
import type { Song } from "@/domain/entities/choir";
import {
  parseToStandardHierarchy,
  type FolderImportEntry,
  type StandardHierarchyTree,
} from "@/domain/services/folder-hierarchy-parser.service";
import { useI18n } from "@/i18n/use-i18n";
import { DEFAULT_CHOIR_SLUG } from "@/infrastructure/config/env";
import { EmptyState } from "../molecules/EmptyState";
import { FeedbackBanner } from "../molecules/FeedbackBanner";
import { FolderHierarchyOrganizerModal } from "../molecules/FolderHierarchyOrganizerModal";
import type { ClassifiedUploadFile } from "../molecules/SongDropZone";
import { BottomNav } from "./BottomNav";
import { ManageAccordion } from "./ManageAccordion";
import { ManagePresentationForm } from "./ManagePresentationForm";
import { ManageSongForm } from "./ManageSongForm";
import { ScreenHeader } from "./ScreenHeader";
import { ThemeOrganizerSection } from "./ThemeOrganizerSection";

type ManageTab = "songs" | "import" | "presentations";

export function ManageScreen() {
  const { t } = useI18n();
  const [role, toggleRole] = useUserRole();
  const storage = useStorageProviders();
  const [data, setData] = useState<HomeDataDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ManageTab>("songs");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [presName, setPresName] = useState("");
  const [presentationFolder, setPresentationFolder] = useState("");
  const [selectedSongId, setSelectedSongId] = useState<string | null>(null);
  const [isNewSong, setIsNewSong] = useState(true);
  const [songTitle, setSongTitle] = useState("");
  const [songNote, setSongNote] = useState("");
  const [songFolder, setSongFolder] = useState("");
  const [songPresId, setSongPresId] = useState("");
  const [queuedFiles, setQueuedFiles] = useState<ClassifiedUploadFile[]>([]);

  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [audioEl, setAudioEl] = useState<HTMLAudioElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingImportTree, setPendingImportTree] =
    useState<StandardHierarchyTree | null>(null);
  const [importingFolder, setImportingFolder] = useState(false);

  const reload = useCallback(async () => {
    const res = await loadHomeUseCase.execute(DEFAULT_CHOIR_SLUG);
    setData(res);
    setSongPresId((prev) => prev || res.presentations[0]?.id || "");
    return res;
  }, []);

  useEffect(() => {
    reload().finally(() => setLoading(false));
  }, [reload]);

  useEffect(() => {
    fileStorage.setProvider(storage.selectedProviderId);
  }, [storage.selectedProviderId]);

  useEffect(() => {
    return () => {
      audioEl?.pause();
    };
  }, [audioEl]);

  const selectedSong =
    !isNewSong && selectedSongId
      ? data?.allSongs.find((s) => s.id === selectedSongId) ?? null
      : null;

  function handleSelectSong(song: Song) {
    setSelectedSongId(song.id);
    setIsNewSong(false);
    setSongTitle(song.title);
    setSongNote(song.note ?? "");
    setSongFolder("");
    setSongPresId(song.presentationId);
    setQueuedFiles([]);
    setFeedback(null);
  }

  function handleNewSong() {
    setSelectedSongId(null);
    setIsNewSong(true);
    setSongTitle("");
    setSongNote("");
    setSongFolder("");
    setSongPresId(data?.presentations[0]?.id ?? "");
    setQueuedFiles([]);
    setFeedback(null);
  }

  async function handleCreatePresentation(e: React.FormEvent) {
    e.preventDefault();
    if (!data || !storage.canCreatePresentation) return;
    try {
      const created = await savePresentationUseCase.execute({
        choirId: data.choir.id,
        name: presName,
        status: "current",
        order: data.presentations.length + 1,
      });
      setPresName("");
      setSongPresId((prev) => prev || created.id);
      setFeedback({ type: "success", message: t.manage.feedbackPresentationSaved });
      await reload();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : t.manage.feedbackError,
      });
    }
  }

  async function handleSaveSong(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    try {
      let targetPresentationId =
        selectedSong?.presentationId || songPresId || data.presentations[0]?.id || "";
      let targetPresentationName =
        data.presentations.find((p) => p.id === targetPresentationId)?.name ?? "";

      if (!selectedSong && !targetPresentationId) {
        const defaultPres = await savePresentationUseCase.execute({
          choirId: data.choir.id,
          name: presentationFolder.trim() || "Repertório Geral",
          status: "current",
        });
        targetPresentationId = defaultPres.id;
        targetPresentationName = defaultPres.name;
        setSongPresId(defaultPres.id);
      }

      const saved = await saveSongUseCase.execute({
        id: selectedSong?.id,
        choirId: data.choir.id,
        presentationId: targetPresentationId,
        title: songTitle,
        note: songNote || null,
        published: true,
      });

      if (queuedFiles.length > 0) {
        for (const item of queuedFiles) {
          await uploadFileUseCase.execute({
            songId: saved.id,
            type: item.type,
            label: item.label,
            file: item.file,
            fileName: item.file.name,
            presentationFolder: presentationFolder.trim() || undefined,
            presentationName: targetPresentationName.trim() || undefined,
            songFolder: songFolder.trim() || undefined,
          });
        }
        setQueuedFiles([]);
      }

      if (selectedSong) {
        setSelectedSongId(saved.id);
        setIsNewSong(false);
      } else {
        setSongTitle("");
        setSongNote("");
        setSongFolder("");
        setSelectedSongId(null);
        setIsNewSong(true);
      }
      setFeedback({ type: "success", message: t.manage.feedbackSongSaved });
      await reload();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : t.manage.feedbackError,
      });
    }
  }

  function deriveSongTitleFromFileName(fileName: string): string {
    return fileName.replace(/\.[^/.]+$/, "").trim() || "Untitled";
  }

  async function uploadClassifiedFiles(files: ClassifiedUploadFile[]) {
    if (!data || files.length === 0) return;
    try {
      let targetSongId = selectedSong?.id;
      let targetPresentationId =
        selectedSong?.presentationId || songPresId || data.presentations[0]?.id || "";
      let targetPresentationName =
        data.presentations.find((p) => p.id === targetPresentationId)?.name ?? "";

      if (!targetSongId) {
        if (!targetPresentationId) {
          const defaultPres = await savePresentationUseCase.execute({
            choirId: data.choir.id,
            name: presentationFolder.trim() || "Repertório Geral",
            status: "current",
          });
          targetPresentationId = defaultPres.id;
          targetPresentationName = defaultPres.name;
          setSongPresId(defaultPres.id);
        }

        const derivedTitle =
          songTitle.trim() || deriveSongTitleFromFileName(files[0].file.name);
        const saved = await saveSongUseCase.execute({
          choirId: data.choir.id,
          presentationId: targetPresentationId,
          title: derivedTitle,
          note: songNote || null,
          published: true,
        });
        targetSongId = saved.id;
        if (!songTitle.trim()) {
          setSongTitle(saved.title);
        }
        setSelectedSongId(saved.id);
        setIsNewSong(false);
      }

      for (const item of files) {
        await uploadFileUseCase.execute({
          songId: targetSongId,
          type: item.type,
          label: item.label,
          file: item.file,
          fileName: item.file.name,
          presentationFolder: presentationFolder.trim() || undefined,
          presentationName: targetPresentationName.trim() || undefined,
          songFolder: songFolder.trim() || undefined,
        });
      }

      setFeedback({ type: "success", message: t.manage.feedbackFileUploaded });
      await reload();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : t.manage.feedbackError,
      });
    }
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
    await uploadClassifiedFiles(files);
  }

  async function handleViewOrDownload(
    storageKey: string,
    fileName: string,
    download: boolean
  ) {
    const blob = await fileStorage.get(storageKey);
    if (!blob) {
      setFeedback({ type: "error", message: t.manage.noLocalBlob });
      return;
    }
    const url = URL.createObjectURL(blob);
    if (download) {
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
    } else {
      window.open(url, "_blank", "noopener");
    }
  }

  async function handlePlayAudio(storageKey: string) {
    if (playingKey === storageKey && audioEl) {
      audioEl.pause();
      setPlayingKey(null);
      return;
    }
    audioEl?.pause();
    const blob = await fileStorage.get(storageKey);
    if (!blob) {
      setFeedback({ type: "error", message: t.manage.uploadAudioToPlay });
      return;
    }
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.onended = () => setPlayingKey(null);
    await audio.play();
    setAudioEl(audio);
    setPlayingKey(storageKey);
  }

  async function handleDeleteSong(songId: string) {
    try {
      await deleteSongPermanentlyUseCase.execute(songId);
      if (selectedSongId === songId) {
        handleNewSong();
      }
      setFeedback({ type: "success", message: t.manage.feedbackSongDeleted });
      await reload();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : t.manage.feedbackError,
      });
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
      const result = await importFolderUseCase.execute({
        choirSlug: DEFAULT_CHOIR_SLUG,
        tree,
      });
      setPendingImportTree(null);
      setFeedback({
        type: "success",
        message: t.folderImport.importSuccess.replace(
          "{count}",
          String(result.uploadedCount)
        ),
      });
      await reload();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : t.manage.feedbackError,
      });
    } finally {
      setImportingFolder(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-20 md:pb-10">
      <ScreenHeader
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
                  songFolder={songFolder}
                  selectedProviderId={storage.selectedProviderId}
                  selectedProviderName={
                    storage.providers.find((p) => p.id === storage.selectedProviderId)?.name ??
                    null
                  }
                  playingStorageKey={playingKey}
                  queuedFiles={queuedFiles}
                  onTitleChange={setSongTitle}
                  onPresentationChange={setSongPresId}
                  onNoteChange={setSongNote}
                  onSongFolderChange={setSongFolder}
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
                  onViewOrDownload={handleViewOrDownload}
                  onPlayAudio={handlePlayAudio}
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
                  presentationFolder={presentationFolder}
                  onPresentationFolderChange={setPresentationFolder}
                  onSubmit={handleCreatePresentation}
                  canCreatePresentation={storage.canCreatePresentation}
                  providers={storage.providers}
                  selectedProviderId={storage.selectedProviderId}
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

      <BottomNav active="manage" role={role} />
    </div>
  );
}
