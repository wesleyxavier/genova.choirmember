"use client";

import { useEffect } from "react";
import { AlertTriangle, FileText, Music, X } from "lucide-react";
import { markSongOpened } from "@/client/presentation/lib/song-news.client";
import type { UserRole } from "@/shared/domain/constants/choir.constants";
import type { Song } from "@/shared/domain/entities/choir";
import { SongFileActions } from "./SongFileActions";
import { hasMissingStandalonePdfs } from "@/shared/domain/services/folder-hierarchy-parser.service";
import { useI18n } from "@/client/i18n/use-i18n";

export interface SongViewerModalProps {
  song: Song | null;
  role: UserRole;
  presentationName?: string;
  onClose: () => void;
}

export function SongViewerModal({
  song,
  role,
  presentationName,
  onClose,
}: SongViewerModalProps) {
  const { t } = useI18n();
  const openedSongId = role === "chorister" ? song?.id : undefined;
  useEffect(() => {
    if (openedSongId) markSongOpened(openedSongId);
  }, [openedSongId]);
  if (!song) return null;

  const files = song.files ?? [];
  const activePdfs = files.filter((f) => f.type === "pdf" && f.active);
  const activeAudios = files.filter((f) => f.type === "audio" && f.active);
  const missingPdfs = hasMissingStandalonePdfs(song);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="song-viewer-title"
    >
      <div className="coral-card w-full max-w-lg max-h-[85vh] overflow-y-auto p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="song-viewer-title"
              className="font-bold text-lg text-[#111827]"
            >
              {song.title}
            </h2>
            {presentationName && (
              <p className="text-xs text-[#4B5563] mt-0.5">{presentationName}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full hover:bg-[#EAF4EE] text-[#111827]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {song.note && (
          <p className="rounded-xl bg-[#EEF0EF] px-3.5 py-2.5 text-xs text-[#111827] whitespace-pre-wrap">
            {song.note}
          </p>
        )}

        {missingPdfs && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[#E5E7E6] bg-[#EEF0EF] text-[#4B5563] px-4 py-3 text-xs"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-bold">{t.songViewer.missingPdfAlertTitle}</p>
              <p>{t.songViewer.missingPdfAlertDescription}</p>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#1F6B4A]">
            {t.songViewer.pdfsTitle}
          </h3>
          {activePdfs.length === 0 ? (
            <p className="text-xs text-[#4B5563]">{t.songViewer.noPdfs}</p>
          ) : (
            <ul className="space-y-1.5">
              {activePdfs.map((pdf) => (
                <li
                  key={pdf.id}
                  data-testid="song-viewer-pdf"
                  className="rounded-xl border border-[#E5E7E6] bg-[#F6F7F6] px-3 py-2 text-xs text-[#111827]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 min-w-0">
                      <FileText className="w-3.5 h-3.5 text-[#1F6B4A] shrink-0" aria-hidden="true" />
                      <span className="truncate font-medium">{pdf.fileName}</span>
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EAF4EE] text-[#1F6B4A] shrink-0">
                      {pdf.label === "Other" ? t.audioLabels.Other : "PDF"}
                    </span>
                  </div>
                  <SongFileActions file={pdf} audience={role} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#1F6B4A]">
            {t.songViewer.tracksTitle}
          </h3>
          {activeAudios.length === 0 ? (
            <p className="text-xs text-[#4B5563]">{t.songViewer.noTracks}</p>
          ) : (
            <ul className="space-y-1.5">
              {activeAudios.map((track) => (
                <li
                  key={track.id}
                  data-testid="song-viewer-track"
                  className="rounded-xl border border-[#E5E7E6] bg-[#F6F7F6] px-3 py-2 text-xs text-[#111827]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 min-w-0">
                      <Music className="w-3.5 h-3.5 text-[#1F6B4A] shrink-0" aria-hidden="true" />
                      <span className="truncate font-medium">{track.fileName}</span>
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EAF4EE] text-[#1F6B4A] shrink-0">
                      {t.audioLabels[track.label as keyof typeof t.audioLabels] ??
                        track.label}
                    </span>
                  </div>
                  <SongFileActions file={track} audience={role} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex justify-end pt-2 border-t border-[#E5E7E6]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 rounded-full bg-[#1F6B4A] text-white text-xs font-bold hover:bg-[#2F7D5B]"
          >
            {t.common.close}
          </button>
        </div>
      </div>
    </div>
  );
}
