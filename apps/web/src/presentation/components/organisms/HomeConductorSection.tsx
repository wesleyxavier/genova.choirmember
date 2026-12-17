"use client";

import Link from "next/link";
import { Copy, Download } from "lucide-react";
import type { Choir, Notice, Presentation, Song } from "@/domain/entities/choir";
import {
  type SongStatus,
  formatFileSize,
  listPendingAttention,
} from "@/domain/services/song.service";
import { useI18n } from "@/i18n/use-i18n";
import { formatGreetingByHour } from "@/presentation/lib/api-client";

export interface HomeConductorSectionProps {
  choir: Choir;
  presentations: Presentation[];
  songs: Song[];
  currentSongs: Song[];
  activeNotice: Notice | null;
  readyCount: number;
  totalCurrentSongs: number;
  currentPresentation: Presentation | null;
  onCopyLink: () => void;
}

function formatTodayDate(locale: string): string {
  try {
    const formatted = new Intl.DateTimeFormat(locale, {
      weekday: "long",
      day: "numeric",
      month: "long",
    }).format(new Date());
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  } catch {
    return "";
  }
}

function buildSongChips(
  song: Song,
  choir: Choir,
  labels: { pdf: string; full: string; instrumental: string }
): Array<{ label: string; present: boolean }> {
  const files = song.files ?? [];
  const hasPdf = files.some((f) => f.type === "pdf");
  const chips: Array<{ label: string; present: boolean }> = [
    { label: labels.pdf, present: hasPdf },
  ];

  const activeVoices = (choir.voices ?? [])
    .filter((v) => v.active)
    .sort((a, b) => a.order - b.order);

  const voicesToShow =
    activeVoices.length > 0
      ? activeVoices
      : [
          { abbr: "S", name: "Soprano", aliases: ["soprano"] },
          { abbr: "C", name: "Contralto", aliases: ["contralto", "alto"] },
          { abbr: "T", name: "Tenor", aliases: ["tenor"] },
          { abbr: "B", name: "Baixo", aliases: ["baixo", "bass"] },
        ];

  for (const voice of voicesToShow) {
    const aliases = new Set([
      voice.name.toLowerCase(),
      voice.abbr.toLowerCase(),
      ...voice.aliases.map((a) => a.toLowerCase()),
    ]);
    const hasVoice = files.some(
      (f) => f.type === "audio" && aliases.has(f.label.toLowerCase())
    );
    chips.push({ label: voice.abbr, present: hasVoice });
  }

  const hasFull = files.some(
    (f) => f.type === "audio" && f.label.toLowerCase() === "full"
  );
  if (hasFull) {
    chips.push({ label: labels.full, present: true });
  }

  const hasInstrumental = files.some(
    (f) => f.type === "audio" && f.label.toLowerCase() === "instrumental"
  );
  if (hasInstrumental) {
    chips.push({ label: labels.instrumental, present: true });
  }

  return chips;
}

export function HomeConductorSection({
  choir,
  songs,
  currentSongs,
  activeNotice,
  readyCount,
  totalCurrentSongs,
  currentPresentation,
  onCopyLink,
}: HomeConductorSectionProps) {
  const { t, locale } = useI18n();
  const pendingSongs = listPendingAttention(songs);

  const totalBytes = songs.reduce(
    (sum, s) =>
      sum +
      (s.files ?? []).reduce((fSum, f) => fSum + (f.sizeBytes || 0), 0),
    0
  );

  const regenteDisplay = choir.regenteName?.trim() || t.welcome.conductorFallback;
  const greeting = `${formatGreetingByHour(t)}, ${regenteDisplay}`;
  const todayLabel = formatTodayDate(locale);

  const progressText = t.home.completeMaterialProgress
    .replace("{ready}", String(readyCount))
    .replace("{total}", String(totalCurrentSongs));

  const progressPct =
    totalCurrentSongs > 0
      ? Math.round((readyCount / totalCurrentSongs) * 100)
      : 0;

  const songsCountText = t.presentations.songsCount.replace(
    "{count}",
    String(totalCurrentSongs)
  );

  function formatPendingStatus(status: Exclude<SongStatus, "ready">): string {
    if (status === "no_pdf") return t.repertoire.statusNoPdf;
    if (status === "no_audio") return t.repertoire.statusNoAudio;
    return t.repertoire.statusDraft;
  }

  const isPublished =
    currentPresentation?.published !== false &&
    currentPresentation?.status === "publicada";

  return (
    <div className="flex flex-col gap-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          {todayLabel && (
            <p className="m-0 mb-1 text-[14px] text-[#5F6672]">{todayLabel}</p>
          )}
          <h1
            data-testid="conductor-greeting"
            className="m-0 text-[28px] sm:text-[32px] font-semibold text-[#111827] leading-tight"
          >
            {greeting}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/apresentacoes"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-[18px] rounded-[10px] border border-[#D1D5DB] bg-white text-[#1F6B4A] text-[14px] font-semibold hover:bg-[#F6F7F6] transition-colors"
          >
            {t.presentations.newPresentation}
          </Link>
          <Link
            href="/importar"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-[18px] rounded-[10px] bg-[#2F7D5B] text-white text-[14px] font-semibold hover:bg-[#1F6B4A] transition-colors"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>{t.home.importFromGoogleDrive}</span>
          </Link>
        </div>
      </div>

      {/* Two-Column Desktop Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-6 items-start">
        {/* Left: Próxima apresentação */}
        <section className="min-w-0 bg-white border border-[#E5E7E6] rounded-[16px] overflow-hidden">
          <div className="px-6 pt-6 pb-5 flex justify-between gap-4 flex-wrap border-b border-[#EEF0EF]">
            <div className="min-w-0">
              <p className="m-0 mb-1.5 text-[12px] font-semibold tracking-[0.06em] uppercase text-[#5F6672]">
                {t.home.nextPresentation}
              </p>
              <h2 className="m-0 mb-1.5 text-[24px] font-semibold text-[#111827] truncate">
                {currentPresentation?.name ?? t.home.noPresentation}
              </h2>
              {currentPresentation && (
                <p className="m-0 text-[14px] text-[#5F6672]">
                  {songsCountText}
                </p>
              )}
            </div>
            {currentPresentation && (
              <div className="flex flex-col items-end gap-2.5 shrink-0">
                <span
                  className={`px-2.5 py-1 rounded-full text-[12px] font-semibold ${
                    isPublished
                      ? "bg-[#EAF4EE] text-[#1F6B4A]"
                      : "bg-[#F1F2F1] text-[#4B5563]"
                  }`}
                >
                  {isPublished
                    ? t.presentations.statusPublished
                    : t.presentations.statusPrep}
                </span>
                <button
                  type="button"
                  onClick={onCopyLink}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-[8px] border border-[#D1D5DB] bg-white text-[#1F6B4A] text-[13px] font-semibold hover:bg-[#F6F7F6] transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.home.copyLink}</span>
                </button>
              </div>
            )}
          </div>

          {currentPresentation && (
            <div className="px-6 pt-4 pb-2 flex items-center gap-3">
              <div className="flex-1 h-2 rounded-full bg-[#EEF0EF] overflow-hidden">
                <div
                  className="h-full bg-[#2F7D5B] transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <span className="text-[13px] font-semibold text-[#111827] shrink-0">
                {progressText}
              </span>
            </div>
          )}

          {currentSongs.length > 0 && (
            <ol className="list-none m-0 px-3 pt-2 pb-4">
              {currentSongs.map((song, idx) => {
                const chips = buildSongChips(song, choir, {
                  pdf: t.common.pdf,
                  full: t.audioLabels.Full,
                  instrumental: t.audioLabels.Instrumental,
                });
                return (
                  <li key={song.id}>
                    <Link
                      href={`/biblioteca/${song.id}`}
                      className="flex items-center gap-3.5 p-3 rounded-[10px] hover:bg-[#F6F7F6] transition-colors"
                    >
                      <span className="w-7 text-[18px] text-[#9CA3AF] text-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="m-0 mb-1.5 text-[15px] font-semibold text-[#111827] truncate">
                          {song.title}
                        </p>
                        <div className="flex gap-1.5 flex-wrap">
                          {chips.map((chip) => (
                            <span
                              key={chip.label}
                              className={`px-2 py-0.5 rounded-[6px] text-[12px] font-semibold ${
                                chip.present
                                  ? "bg-[#EAF4EE] text-[#1F6B4A]"
                                  : "bg-[#F1F2F1] text-[#4B5563]"
                              }`}
                            >
                              {chip.label}
                            </span>
                          ))}
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {/* Right: 3 stacked white cards */}
        <div className="min-w-0 flex flex-col gap-6">
          {/* Card 1: Falta material */}
          <section className="bg-white border border-[#E5E7E6] rounded-[16px] px-6 py-5">
            <h2 className="m-0 mb-3 text-[18px] font-semibold text-[#111827]">
              {t.library.missingMaterialSection}
            </h2>
            {pendingSongs.length === 0 ? (
              <p className="m-0 text-[14px] text-[#4B5563]">{t.home.allReady}</p>
            ) : (
              <ul className="list-none m-0 p-0 flex flex-col">
                {pendingSongs.slice(0, 6).map((item, idx) => (
                  <li key={item.songId}>
                    <Link
                      href={`/biblioteca/${item.songId}`}
                      className={`flex justify-between gap-3 py-2.5 text-[14px] text-[#111827] hover:text-[#1F6B4A] transition-colors ${
                        idx < Math.min(pendingSongs.length, 6) - 1
                          ? "border-b border-[#EEF0EF]"
                          : ""
                      }`}
                    >
                      <span className="font-semibold truncate">
                        {item.title}
                      </span>
                      <span className="text-[#4B5563] shrink-0">
                        {formatPendingStatus(item.status)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Card 2: Recado aos coralistas */}
          <section className="bg-white border border-[#E5E7E6] rounded-[16px] px-6 py-5">
            <div className="flex justify-between items-center mb-2">
              <h2 className="m-0 text-[18px] font-semibold text-[#111827]">
                {t.home.conductorNoticeTitle}
              </h2>
              <Link
                href="/recados"
                className="text-[13px] font-semibold text-[#1F6B4A] hover:underline"
              >
                {t.common.edit}
              </Link>
            </div>
            <p className="m-0 text-[14px] leading-[1.55] text-[#374151] whitespace-pre-wrap break-words">
              {activeNotice?.text ||
                choir.conductorNote ||
                t.home.noConductorNote}
            </p>
          </section>

          {/* Card 3: Armazenamento */}
          <section className="bg-white border border-[#E5E7E6] rounded-[16px] px-6 py-5">
            <div className="flex justify-between items-baseline mb-2.5">
              <h2 className="m-0 text-[18px] font-semibold text-[#111827]">
                {t.home.storageTitle}
              </h2>
              <span className="text-[13px] text-[#5F6672]">
                {t.importFlow.sourceDrive}
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#EEF0EF] overflow-hidden mb-2">
              <div
                className="h-full bg-[#2F7D5B]"
                style={{ width: totalBytes > 0 ? "12%" : "0%" }}
              />
            </div>
            <p className="m-0 text-[13px] text-[#5F6672]">
              {formatFileSize(totalBytes)} {t.library.driveUsageInUse}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
