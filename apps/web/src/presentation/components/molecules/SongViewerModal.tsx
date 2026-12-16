"use client";

import { AlertTriangle, FileText, Music, X } from "lucide-react";
import type { Song } from "@/domain/entities/choir";
import { hasMissingStandalonePdfs } from "@/domain/services/folder-hierarchy-parser.service";
import { useI18n } from "@/i18n/use-i18n";

export interface SongViewerModalProps {
  song: Song;
  presentationName?: string;
  onClose: () => void;
}

export function SongViewerModal({
  song,
  presentationName,
  onClose,
}: SongViewerModalProps) {
  const { t } = useI18n();
  const activePdfs = song.files.filter((f) => f.type === "pdf" && f.active);
  const activeAudios = song.files.filter((f) => f.type === "audio" && f.active);
  const missingPdfs = hasMissingStandalonePdfs(song);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="song-viewer-title"
    >
      <div className="coral-card w-full max-w-lg max-h-[85vh] overflow-y-auto p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="song-viewer-title"
              className="font-bold text-lg text-[#2B2118]"
            >
              {song.title}
            </h2>
            {presentationName && (
              <p className="text-xs text-[#6B5B4B] mt-0.5">{presentationName}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="p-1.5 rounded-full hover:bg-[#E5EFE8] text-[#2B2118]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {missingPdfs && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 px-4 py-3 text-xs"
          >
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">{t.songViewer.missingPdfAlertTitle}</p>
              <p>{t.songViewer.missingPdfAlertDescription}</p>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#1F5236]">
            {t.songViewer.pdfsTitle}
          </h3>
          {activePdfs.length === 0 ? (
            <p className="text-xs text-[#6B5B4B]">{t.songViewer.noPdfs}</p>
          ) : (
            <ul className="space-y-1.5">
              {activePdfs.map((pdf) => (
                <li
                  key={pdf.id}
                  className="flex items-center gap-2 rounded-xl border border-[#E5D7C3] bg-[#FFFDF9] px-3 py-2 text-xs text-[#2B2118]"
                >
                  <FileText className="w-3.5 h-3.5 text-[#1F5236] shrink-0" />
                  <span className="truncate font-medium">{pdf.fileName}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#1F5236]">
            {t.songViewer.tracksTitle}
          </h3>
          {activeAudios.length === 0 ? (
            <p className="text-xs text-[#6B5B4B]">{t.songViewer.noTracks}</p>
          ) : (
            <ul className="space-y-1.5">
              {activeAudios.map((track) => (
                <li
                  key={track.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#E5D7C3] bg-[#FFFDF9] px-3 py-2 text-xs text-[#2B2118]"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Music className="w-3.5 h-3.5 text-[#1F5236] shrink-0" />
                    <span className="truncate font-medium">{track.fileName}</span>
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E5EFE8] text-[#1F5236] shrink-0">
                    {t.audioLabels[track.label as keyof typeof t.audioLabels] ??
                      track.label}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex justify-end pt-2 border-t border-[#E5D7C3]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full bg-[#1F5236] text-white text-xs font-bold"
          >
            {t.common.close}
          </button>
        </div>
      </div>
    </div>
  );
}
