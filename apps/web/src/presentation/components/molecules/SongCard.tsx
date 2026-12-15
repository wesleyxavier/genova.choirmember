"use client";

import type { Song } from "@/domain/entities/choir";
import { computeSongStatus, type SongStatus } from "@/domain/services/song.service";
import { useI18n } from "@/i18n/use-i18n";
import { Badge } from "../atoms/Badge";
import { Card } from "../atoms/Card";

interface SongCardProps {
  song: Song;
  presentationName?: string;
}

function statusVariant(status: SongStatus): "success" | "warning" | "neutral" {
  if (status === "ready") return "success";
  if (status === "draft") return "neutral";
  return "warning";
}

export function SongCard({ song, presentationName }: SongCardProps) {
  const { t } = useI18n();
  const status = computeSongStatus(song);

  const statusText: Record<SongStatus, string> = {
    ready: t.repertoire.statusReady,
    no_pdf: t.repertoire.statusNoPdf,
    no_audio: t.repertoire.statusNoAudio,
    draft: t.repertoire.statusDraft,
  };

  const activeAudios = song.files.filter((f) => f.type === "audio" && f.active);
  const audioSummary =
    activeAudios.length > 0
      ? activeAudios.map((a) => t.audioLabels[a.label as keyof typeof t.audioLabels] ?? a.label).join(" • ")
      : t.common.noAudio;

  return (
    <Card className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900">{song.title}</h3>
          {presentationName && (
            <p className="text-xs font-medium text-slate-500">{presentationName}</p>
          )}
        </div>
        <Badge variant={statusVariant(status)}>{statusText[status]}</Badge>
      </div>
      {song.note && <p className="text-sm text-slate-600">{song.note}</p>}
      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-500">
        <span>{audioSummary}</span>
      </div>
    </Card>
  );
}
