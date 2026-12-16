"use client";

import React from "react";
import {
  Check,
  Copy,
  Download,
  Eye,
  FileText,
  Pause,
  Play,
  Trash2,
} from "lucide-react";
import { useStorageFolders } from "@/application/hooks/use-storage-folders";
import type { AudioLabel, FileType } from "@/domain/constants/choir.constants";
import type { Presentation, Song } from "@/domain/entities/choir";
import { formatFileSize } from "@/domain/services/song.service";
import { useI18n } from "@/i18n/use-i18n";
import { SongDropZone, type ClassifiedUploadFile } from "../molecules/SongDropZone";
import { StorageFolderPicker } from "../molecules/StorageFolderPicker";

export interface ManageSongFormProps {
  selectedSong: Song | null;
  isNewSong: boolean;
  presentations: Presentation[];
  title: string;
  presentationId: string;
  note: string;
  songFolder?: string;
  selectedProviderId?: string | null;
  selectedProviderName?: string | null;
  playingStorageKey: string | null;
  queuedFiles?: ClassifiedUploadFile[];
  onTitleChange: (value: string) => void;
  onPresentationChange: (value: string) => void;
  onNoteChange: (value: string) => void;
  onSongFolderChange?: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
  onCopyLink: (songId: string) => void;
  onUploadFile?: (type: FileType, label: "PDF" | AudioLabel, file: File | undefined) => void;
  onFilesSelected: (files: ClassifiedUploadFile[]) => void;
  onRemoveQueuedFile?: (index: number) => void;
  onViewOrDownload: (storageKey: string, fileName: string, download: boolean) => void;
  onPlayAudio: (storageKey: string) => void;
  onDeleteSong: (songId: string) => void;
}

export function ManageSongForm({
  selectedSong,
  isNewSong,
  presentations,
  title,
  presentationId,
  note,
  songFolder = "",
  selectedProviderId = null,
  selectedProviderName = null,
  playingStorageKey,
  queuedFiles = [],
  onTitleChange,
  onPresentationChange,
  onNoteChange,
  onSongFolderChange,
  onSubmit,
  onCancel,
  onCopyLink,
  onFilesSelected,
  onRemoveQueuedFile,
  onViewOrDownload,
  onPlayAudio,
  onDeleteSong,
}: ManageSongFormProps) {
  const { t } = useI18n();
  const { folders, loading: foldersLoading, refresh: refreshFolders } =
    useStorageFolders(selectedProviderId);
  const activeFiles = selectedSong?.files.filter((f) => f.active) ?? [];

  return (
    <section className="lg:col-span-7 coral-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif-hero text-xl font-bold text-[#2B2118]">
          {isNewSong || !selectedSong ? t.manage.newSong : t.manage.editSong}
        </h2>
        {selectedSong && (
          <button
            type="button"
            onClick={() => onCopyLink(selectedSong.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#EADDCB] text-xs font-bold text-[#2B2118] hover:bg-[#F1E6D6]"
          >
            <Copy className="w-3.5 h-3.5" />
            {t.manage.copySongLink}
          </button>
        )}
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="song-title-input"
            className="block text-xs font-bold text-[#2B2118] mb-1"
          >
            {t.manage.songTitle}
          </label>
          <input
            id="song-title-input"
            type="text"
            required
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            className="w-full rounded-xl border border-[#EADDCB] bg-white px-3 py-2 text-sm text-[#2B2118]"
          />
        </div>

        <div>
          <label
            htmlFor="song-note-input"
            className="block text-xs font-bold text-[#2B2118] mb-1"
          >
            {t.manage.songNote}
          </label>
          <textarea
            id="song-note-input"
            rows={2}
            maxLength={200}
            value={note}
            onChange={(e) => onNoteChange(e.target.value)}
            className="w-full rounded-xl border border-[#EADDCB] bg-white px-3 py-2 text-sm text-[#2B2118]"
          />
        </div>

        <StorageFolderPicker
          id="song-folder-input"
          label={t.manage.songFolder}
          value={songFolder}
          onChange={(value) => onSongFolderChange?.(value)}
          folders={folders}
          loading={foldersLoading}
          onRefresh={() => void refreshFolders()}
          providerId={selectedProviderId}
          providerName={selectedProviderName}
        />

        <div className="space-y-1.5">
          <SongDropZone onFilesSelected={onFilesSelected} />
          <p className="text-[11px] text-[#6B5B4B] px-1">
            {t.manage.uploadSuggestionHint}
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold text-[#2B2118]">
            {t.manage.uploadedFilesTitle}
          </p>
          {activeFiles.length === 0 && queuedFiles.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#EADDCB] bg-[#F8F1E6]/60 px-3 py-4 text-center text-xs text-[#6B5B4B]">
              {t.manage.noFilesUploaded}
            </p>
          ) : (
            <div className="space-y-2">
              {queuedFiles.map((queued, index) => {
                const localizedLabel =
                  queued.label !== "PDF" ? t.audioLabels[queued.label] : queued.label;
                return (
                  <div
                    key={`queued-${queued.file.name}-${index}`}
                    data-testid={`queued-file-${index}`}
                    className="rounded-xl border border-dashed border-[#1F5236]/40 bg-[#F8F1E6] p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {queued.type === "pdf" ? (
                        <FileText className="w-4 h-4 text-[#B83B35] shrink-0" />
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#EADDCB]/80 text-[10px] font-bold text-[#2B2118] shrink-0">
                          {localizedLabel}
                        </span>
                      )}
                      <span className="text-xs font-medium text-[#2B2118] truncate">
                        {queued.file.name} ({formatFileSize(queued.file.size)})
                      </span>
                    </div>
                    {onRemoveQueuedFile && (
                      <button
                        type="button"
                        aria-label={t.common.delete}
                        onClick={() => onRemoveQueuedFile(index)}
                        className="p-1.5 rounded-full border border-[#EADDCB] bg-white text-[#B83B35] hover:bg-[#B83B35]/10 shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
              {activeFiles.map((file) => {
                if (file.type === "pdf") {
                  return (
                    <div
                      key={file.id}
                      className="rounded-xl border border-[#EADDCB] bg-[#F8F1E6] p-3 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 text-xs min-w-0">
                        <FileText className="w-4 h-4 text-[#B83B35] shrink-0" />
                        <span className="font-bold text-[#2B2118] truncate">
                          {file.fileName} ({formatFileSize(file.sizeBytes)})
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            onViewOrDownload(
                              file.storageKey,
                              file.fileName,
                              false
                            )
                          }
                          className="px-3 py-1 rounded-full border border-[#EADDCB] bg-white text-xs font-bold text-[#2B2118]"
                        >
                          <Eye className="w-3.5 h-3.5 inline mr-1" />
                          {t.manage.viewPdf}
                        </button>
                        <button
                          type="button"
                          aria-label={t.manage.downloadPdf}
                          onClick={() =>
                            onViewOrDownload(
                              file.storageKey,
                              file.fileName,
                              true
                            )
                          }
                          className="p-1.5 rounded-full border border-[#EADDCB] bg-white text-[#2B2118]"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                }

                const isPlaying = playingStorageKey === file.storageKey;
                const localizedLabel =
                  file.label !== "PDF" ? t.audioLabels[file.label] : file.label;

                return (
                  <div
                    key={file.id}
                    className="rounded-xl border border-[#EADDCB] bg-[#F8F1E6] p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        aria-label={`${t.manage.playTrack} ${localizedLabel}`}
                        onClick={() => onPlayAudio(file.storageKey)}
                        className="w-8 h-8 rounded-full bg-[#1F5236] text-white flex items-center justify-center shrink-0"
                      >
                        {isPlaying ? (
                          <Pause className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <div className="min-w-0 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#EADDCB]/80 text-[10px] font-bold text-[#2B2118] shrink-0">
                          {localizedLabel}
                        </span>
                        <span className="text-xs font-medium text-[#2B2118] truncate">
                          {file.fileName} ({formatFileSize(file.sizeBytes)})
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      aria-label={`${t.manage.downloadTrack} ${localizedLabel}`}
                      onClick={() =>
                        onViewOrDownload(file.storageKey, file.fileName, true)
                      }
                      className="p-1.5 rounded-full border border-[#EADDCB] bg-white text-[#2B2118] shrink-0"
                    >
                      <Download className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#EADDCB]">
          {selectedSong ? (
            <button
              type="button"
              onClick={() => onDeleteSong(selectedSong.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#B83B35]/40 text-xs font-bold text-[#B83B35] hover:bg-[#B83B35]/10"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {t.common.delete}
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-full border border-[#EADDCB] text-xs font-bold text-[#2B2118] hover:bg-[#F1E6D6]"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#1F5236] text-white text-xs font-bold hover:bg-[#173F29]"
            >
              <Check className="w-4 h-4" />
              {t.common.save}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
