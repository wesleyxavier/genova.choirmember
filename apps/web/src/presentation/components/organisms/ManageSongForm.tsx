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
import { AUDIO_LABELS, type AudioLabel, type FileType } from "@/domain/constants/choir.constants";
import type { Presentation, Song } from "@/domain/entities/choir";
import { formatFileSize } from "@/domain/services/song.service";
import { useI18n } from "@/i18n/use-i18n";

export interface ManageSongFormProps {
  selectedSong: Song | null;
  isNewSong: boolean;
  presentations: Presentation[];
  title: string;
  presentationId: string;
  note: string;
  playingStorageKey: string | null;
  onTitleChange: (value: string) => void;
  onPresentationChange: (value: string) => void;
  onNoteChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
  onCopyLink: (songId: string) => void;
  onUploadFile: (type: FileType, label: "PDF" | AudioLabel, file: File | undefined) => void;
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
  playingStorageKey,
  onTitleChange,
  onPresentationChange,
  onNoteChange,
  onSubmit,
  onCancel,
  onCopyLink,
  onUploadFile,
  onViewOrDownload,
  onPlayAudio,
  onDeleteSong,
}: ManageSongFormProps) {
  const { t } = useI18n();
  const activePdf = selectedSong?.files.find((f) => f.type === "pdf" && f.active) ?? null;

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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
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
              htmlFor="song-presentation-select"
              className="block text-xs font-bold text-[#2B2118] mb-1"
            >
              {t.manage.songPresentation}
            </label>
            <select
              id="song-presentation-select"
              value={presentationId}
              onChange={(e) => onPresentationChange(e.target.value)}
              aria-label={t.manage.songPresentation}
              className="w-full rounded-xl border border-[#EADDCB] bg-white px-3 py-2 text-sm text-[#2B2118]"
            >
              {presentations.map((pres) => (
                <option key={pres.id} value={pres.id}>
                  {pres.name}
                </option>
              ))}
            </select>
          </div>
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

        {selectedSong ? (
          <>
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#2B2118]">
                {t.manage.pdfSectionTitle}
              </p>
              <div className="rounded-xl border border-[#EADDCB] bg-[#F8F1E6] p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs min-w-0">
                  <FileText className="w-4 h-4 text-[#B83B35] shrink-0" />
                  <span className="font-bold text-[#2B2118] truncate">
                    {activePdf
                      ? `${activePdf.fileName} (${formatFileSize(activePdf.sizeBytes)})`
                      : t.manage.noPdfUploaded}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {activePdf && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          onViewOrDownload(
                            activePdf.storageKey,
                            activePdf.fileName,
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
                            activePdf.storageKey,
                            activePdf.fileName,
                            true
                          )
                        }
                        className="p-1.5 rounded-full border border-[#EADDCB] bg-white text-[#2B2118]"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                  <label className="px-3 py-1 rounded-full border border-[#EADDCB] bg-white text-xs font-bold text-[#2B2118] cursor-pointer hover:bg-[#F1E6D6]">
                    {t.manage.replaceFile}
                    <input
                      type="file"
                      accept="application/pdf"
                      className="hidden"
                      onChange={(e) =>
                        onUploadFile("pdf", "PDF", e.target.files?.[0])
                      }
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-[#2B2118]">
                {t.manage.audioTracksTitle}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {AUDIO_LABELS.map((label) => {
                  const file = selectedSong.files.find(
                    (f) => f.label === label && f.active
                  );
                  const isPlaying = file && playingStorageKey === file.storageKey;
                  const localizedLabel = t.audioLabels[label];
                  return (
                    <div
                      key={label}
                      className="rounded-xl border border-[#EADDCB] bg-[#F8F1E6] p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          aria-label={`${t.manage.playTrack} ${localizedLabel}`}
                          onClick={() => file && onPlayAudio(file.storageKey)}
                          disabled={!file}
                          className="w-8 h-8 rounded-full bg-[#1F5236] text-white flex items-center justify-center shrink-0 disabled:opacity-40"
                        >
                          {isPlaying ? (
                            <Pause className="w-3.5 h-3.5" />
                          ) : (
                            <Play className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#2B2118]">
                            {localizedLabel}
                          </p>
                          <p className="text-[11px] text-[#6B5B4B] truncate">
                            {file
                              ? `${file.fileName} (${formatFileSize(file.sizeBytes)})`
                              : t.manage.notUploaded}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <label className="px-2.5 py-1 rounded-full border border-[#EADDCB] bg-white text-[11px] font-bold text-[#2B2118] cursor-pointer">
                          {t.manage.replaceFile}
                          <input
                            type="file"
                            accept="audio/*"
                            className="hidden"
                            onChange={(e) =>
                              onUploadFile("audio", label, e.target.files?.[0])
                            }
                          />
                        </label>
                        {file && (
                          <button
                            type="button"
                            aria-label={`${t.manage.downloadTrack} ${localizedLabel}`}
                            onClick={() =>
                              onViewOrDownload(
                                file.storageKey,
                                file.fileName,
                                true
                              )
                            }
                            className="p-1.5 rounded-full border border-[#EADDCB] bg-white text-[#2B2118]"
                          >
                            <Download className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          <p className="text-xs text-[#6B5B4B] rounded-xl border border-dashed border-[#EADDCB] bg-[#FCF8F2] px-3 py-2.5">
            {t.manage.saveSongFirstForFiles}
          </p>
        )}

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
