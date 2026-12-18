"use client";

import Link from "next/link";
import { useState } from "react";
import { Copy } from "lucide-react";
import type { ChoirVoice, Presentation, Song } from "@/shared/domain/entities/choir";
import {
  computeSongMaterial,
  formatDuration,
  listPresentationDates,
  listPresentationSongs,
  songDurationSec,
} from "@/shared/domain/services/home.service";
import { useI18n } from "@/client/i18n/use-i18n";
import { formatLongDay, formatSongCount } from "@/client/presentation/lib/home-format";
import { MaterialChip } from "../atoms/MaterialChip";

export function HomeNextPresentationCard({
  presentation,
  songs,
  voices,
}: {
  presentation: Presentation;
  songs: Song[];
  voices: ChoirVoice[];
}) {
  const { t, locale } = useI18n();
  const [copied, setCopied] = useState(false);
  const rows = listPresentationSongs(presentation, songs).map((song) => ({
    song,
    material: computeSongMaterial(song, voices),
    duration: songDurationSec(song),
  }));
  const ready = rows.filter((r) => r.material.complete).length;
  const dates = listPresentationDates(presentation);
  const formattedDates =
    dates.length > 0 ? dates.map((d) => formatLongDay(d, locale)).join(" · ") : null;
  const subtitle = [
    formattedDates,
    formatSongCount(rows.length, t.home),
  ]
    .filter(Boolean)
    .join(" · ");
  const href = `/apresentacoes/${encodeURIComponent(presentation.id)}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${href}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section
      data-testid="home-next-presentation"
      className="min-w-0 rounded-[16px] border border-[#E5E7E6] bg-white"
    >
      <div className="flex items-start justify-between gap-4 border-b border-[#EEF0EF] px-6 pt-6 pb-5">
        <div className="min-w-0">
          <p className="m-0 mb-1.5 text-[12px] leading-[15px] font-semibold uppercase tracking-[0.06em] text-[#5F6672]">
            {t.home.nextPresentation}
          </p>
          <h2 className="m-0 mb-1.5 text-[24px] leading-[29px] font-semibold tracking-[-0.01em] text-[#111827]">
            <Link href={href}>{presentation.name}</Link>
          </h2>
          <p className="m-0 text-[14px] leading-[17px] text-[#5F6672]">{subtitle}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2.5">
          <span className="rounded-full bg-[#EAF4EE] px-2.5 py-1 text-[12px] leading-[15px] font-semibold text-[#1F6B4A]">
            {t.presentations.statusPublished}
          </span>
          <button
            type="button"
            onClick={() => void copyLink()}
            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[#D1D5DB] bg-white px-3 text-[13px] font-semibold text-[#1F6B4A]"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            <span aria-live="polite">{copied ? t.home.linkCopied : t.home.copyLink}</span>
          </button>
        </div>
      </div>

      {rows.length > 0 && (
        <div className="flex items-center gap-3 px-6 pt-4 pb-2">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#EEF0EF]">
            <div
              className="h-full bg-[#2F7D5B]"
              style={{ width: `${Math.round((ready / rows.length) * 100)}%` }}
            />
          </div>
          <span className="text-[13px] leading-4 font-semibold text-[#111827]">
            {t.home.completeMaterialProgress
              .replace("{ready}", String(ready))
              .replace("{total}", String(rows.length))}
          </span>
        </div>
      )}

      <ol className="m-0 list-none px-3 pt-2 pb-4">
        {rows.map(({ song, material, duration }, index) => (
          <li
            key={song.id}
            data-testid="home-song-row"
            className="flex items-center gap-3.5 rounded-[10px] p-3"
          >
            <span className="w-7 shrink-0 text-center text-[18px] leading-[21px] text-[#9CA3AF]">
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="m-0 mb-1.5 text-[15px] leading-[19px] font-semibold text-[#111827]">
                {song.title}
              </p>
              <div className="flex flex-wrap gap-1.5">
                <MaterialChip label={t.common.pdf} present={material.hasPdf} />
                {material.voices.map(({ voice, present }) => (
                  <MaterialChip key={voice.id} label={voice.abbr} present={present} />
                ))}
                {material.hasFull && <MaterialChip label={t.home.chipAll} present />}
                {material.hasPlayback && <MaterialChip label={t.home.chipPlayback} present />}
              </div>
            </div>
            {duration !== null && (
              <span className="text-[13px] leading-4 text-[#5F6672]">
                {formatDuration(duration)}
              </span>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
