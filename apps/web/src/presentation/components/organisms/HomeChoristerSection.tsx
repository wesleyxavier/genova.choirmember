"use client";

import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { Choir, Notice, Presentation, Song } from "@/domain/entities/choir";
import { computeSongStatus } from "@/domain/services/song.service";
import { useI18n } from "@/i18n/use-i18n";
import {
  type ChoristerProfile,
  formatGreetingByHour,
} from "@/presentation/lib/api-client";

export interface HomeChoristerSectionProps {
  choir: Choir;
  currentPresentation: Presentation | null;
  currentSongs: Song[];
  activeNotice: Notice | null;
  profile: ChoristerProfile;
}

export function HomeChoristerSection({
  choir,
  currentPresentation,
  currentSongs,
  activeNotice,
  profile,
}: HomeChoristerSectionProps) {
  const { t } = useI18n();
  const greetingPrefix = formatGreetingByHour(t);
  const displayName = profile.name?.trim() || t.welcome.choristerFallback;
  const greetingTitle = `${greetingPrefix}, ${displayName}`;

  const songsCountText = t.presentations.songsCount.replace(
    "{count}",
    String(currentSongs.length)
  );

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      {/* Greeting + Meu naipe pill */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            data-testid="chorister-greeting"
            className="m-0 text-[24px] sm:text-[28px] font-semibold text-[#111827] leading-tight"
          >
            {greetingTitle}
          </h1>
          <p className="m-0 mt-0.5 text-[13px] text-[#5F6672]">{choir.name}</p>
        </div>

        <Link
          href="/bem-vindo"
          className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full border border-[#D1D5DB] bg-white text-[#1F6B4A] text-[13px] font-semibold hover:bg-[#F6F7F6] transition-colors"
        >
          <span>
            {t.home.myVoice}:{" "}
            {profile.voiceName || t.navV3.noVoiceSelected}
          </span>
          <ChevronDown className="w-3 h-3 shrink-0" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-4 sm:gap-6 items-start">
        <div className="flex flex-col gap-4">
          {/* Hero Card: Próxima apresentação */}
          <section className="bg-[#2F7D5B] text-white rounded-[16px] p-[18px] sm:p-6">
            <p className="m-0 mb-1.5 text-[12px] font-semibold tracking-[0.06em] uppercase text-[#D7E5DC]">
              {t.home.nextPresentation}
            </p>
            <h2 className="m-0 mb-1 text-[22px] font-semibold text-white">
              {currentPresentation?.name ?? t.home.noPresentation}
            </h2>
            {currentPresentation && (
              <p className="m-0 mb-4 text-[13px] text-[#D7E5DC]">
                {songsCountText}
              </p>
            )}
            <Link
              href={
                currentPresentation
                  ? `/apresentacoes/${currentPresentation.id}`
                  : "/repertorio"
              }
              className="flex items-center justify-center gap-2 min-h-[48px] rounded-[12px] bg-white/15 hover:bg-white/25 text-white text-[15px] font-bold transition-colors"
            >
              <span>
                {currentPresentation ? t.home.viewSongs : t.home.studyRepertoire}
              </span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </section>

          {/* Recado do regente */}
          <section className="bg-white border border-[#E5E7E6] rounded-[16px] px-4 py-3.5 sm:px-6 sm:py-5">
            <div className="flex items-center justify-between gap-2 mb-1">
              <p className="m-0 text-[13px] font-bold text-[#4B5563]">
                {t.home.conductorNoteTitle}
              </p>
              <Link
                href="/recados"
                className="text-[12px] font-semibold text-[#1F6B4A] hover:underline"
              >
                {t.common.open}
              </Link>
            </div>
            <p className="m-0 text-[14px] leading-[1.5] text-[#374151] whitespace-pre-wrap break-words">
              {activeNotice?.text ||
                choir.conductorNote ||
                t.home.noConductorNote}
            </p>
          </section>
        </div>

        {/* Novidades */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <h2 className="m-0 text-[16px] font-semibold text-[#111827]">
              {t.home.newsTitle}
            </h2>
            <Link
              href="/repertorio"
              className="text-[13px] font-semibold text-[#1F6B4A] hover:underline inline-flex items-center gap-1"
            >
              <span>{t.home.viewRepertoireShort}</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
          {currentSongs.length === 0 ? (
            <div className="bg-white border border-[#E5E7E6] rounded-[14px] px-4 py-4">
              <p className="m-0 text-[13px] text-[#4B5563]">
                {t.repertoire.emptyTitle}
              </p>
            </div>
          ) : (
            <ul className="list-none m-0 p-0 bg-white border border-[#E5E7E6] rounded-[14px] overflow-hidden divide-y divide-[#F3F4F3]">
              {currentSongs.slice(0, 5).map((song, idx) => {
                const status = computeSongStatus(song);
                const badgeText =
                  idx === 0
                    ? t.repertoire.badgeNew
                    : status === "ready"
                      ? t.home.audioUpdated
                      : t.repertoire.statusNoAudio;
                const badgeClass =
                  idx === 0
                    ? "bg-[#2F7D5B] text-white"
                    : status === "ready"
                      ? "bg-[#EAF4EE] text-[#1F6B4A]"
                      : "bg-[#F1F2F1] text-[#4B5563]";
                return (
                  <li
                    key={song.id}
                    className="flex justify-between items-center gap-3 px-3.5 py-3"
                  >
                    <Link
                      href={`/repertorio`}
                      className="text-[14px] font-semibold text-[#111827] hover:text-[#1F6B4A] truncate"
                    >
                      {song.title}
                    </Link>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[12px] font-semibold whitespace-nowrap shrink-0 ${badgeClass}`}
                    >
                      {badgeText}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
