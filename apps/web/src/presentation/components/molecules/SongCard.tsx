"use client";

import { ChevronRight, Music } from "lucide-react";
import type { Song } from "@/domain/entities/choir";
import { useI18n } from "@/i18n/use-i18n";

export interface SongCardProps {
  song: Song;
  presentationName?: string;
  badge?: "new" | "updated" | null;
  onClick?: () => void;
}

export function SongCard({
  song,
  presentationName,
  badge,
  onClick,
}: SongCardProps) {
  const { t } = useI18n();

  const activeAudios = song.files.filter((f) => f.type === "audio" && f.active);
  const audioSummary =
    activeAudios.length > 0
      ? activeAudios
          .map(
            (a) =>
              t.audioLabels[a.label as keyof typeof t.audioLabels] ?? a.label
          )
          .join(" • ")
      : t.common.noAudio;

  const badgeText =
    badge === "new"
      ? t.repertoire.badgeNew
      : badge === "updated"
        ? t.repertoire.badgeUpdated
        : null;

  const content = (
    <>
      {badgeText && (
        <span className="absolute -top-2 right-3 bg-[#E07B2C] text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full">
          {badgeText}
        </span>
      )}
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-full bg-[#E5EFE8] flex items-center justify-center shrink-0">
          <Music className="w-4 h-4 text-[#1F5236]" />
        </div>
        <div className="min-w-0">
          <h3 className="font-bold text-sm md:text-base text-[#2B2118] truncate">
            {song.title}
          </h3>
          <p className="text-xs text-[#6B5B4B] truncate">{audioSummary}</p>
          {presentationName && (
            <p className="text-[11px] text-[#6B5B4B]/80 truncate mt-0.5">
              {presentationName}
            </p>
          )}
        </div>
      </div>
      <ChevronRight className="w-4 h-4 text-[#6B5B4B] shrink-0" />
    </>
  );

  const cardClasses =
    "coral-music-card p-4 text-left flex items-center justify-between gap-3 relative hover:brightness-[0.99] transition w-full";

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cardClasses}>
        {content}
      </button>
    );
  }

  return <div className={cardClasses}>{content}</div>;
}
