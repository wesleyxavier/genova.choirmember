"use client";

import { CheckCircle2, Clock, XCircle } from "lucide-react";
import type { ImportSongDraft, ImportTrackDraft } from "@/shared/domain/entities/import-job";
import { useI18n } from "@/client/i18n/use-i18n";

function FileStatus({ status }: { status: ImportTrackDraft["status"] }) {
  const { t } = useI18n();
  if (status === "done") {
    return (
      <span className="inline-flex items-center gap-1 font-semibold text-[#1F6B4A]">
        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
        {t.importFlow.fileOk}
      </span>
    );
  }
  if (status === "error") {
    return (
      <span className="inline-flex items-center gap-1 font-semibold text-[#B71C1C]">
        <XCircle className="w-4 h-4" aria-hidden="true" />
        {t.importFlow.fileFailed}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[#4B5563]">
      <Clock className="w-4 h-4" aria-hidden="true" />
      {t.importFlow.filePending}
    </span>
  );
}

export function ImportSongProgressList({ songs }: { songs: ImportSongDraft[] }) {
  return (
    <ul className="coral-card divide-y divide-[#E5E7E6]">
      {songs
        .filter((song) => song.included)
        .map((song) => (
          <li key={song.id} className="px-4 py-3 space-y-2 text-sm">
            <p className="font-semibold text-[#111827]">{song.title}</p>
            <ul className="space-y-1.5">
              {song.tracks
                .filter((track) => track.included)
                .map((track) => (
                  <li
                    key={track.id}
                    data-testid="import-file-row"
                    data-status={track.status}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="min-w-0 truncate text-[#4B5563]">{track.fileName}</span>
                    <FileStatus status={track.status} />
                  </li>
                ))}
            </ul>
          </li>
        ))}
    </ul>
  );
}
