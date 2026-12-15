"use client";

import Link from "next/link";
import { BookOpen, ChevronRight, Mic, Music, Play, Trophy, Volume2 } from "lucide-react";
import type { HomeDataDto } from "@/application/use-cases/home/load-home.usecase";
import type { Song } from "@/domain/entities/choir";
import { computeSongStatus, summarizeAudioTracks } from "@/domain/services/song.service";
import { useI18n } from "@/i18n/use-i18n";

export interface HomeChoristerSectionProps {
  data: HomeDataDto;
  featuredSong: Song | null;
  currentSongs: Song[];
}

export function HomeChoristerSection({
  data,
  featuredSong,
  currentSongs,
}: HomeChoristerSectionProps) {
  const { t } = useI18n();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      <section className="space-y-4">
        <div className="rounded-2xl bg-[#1F5236] text-white p-5 space-y-4 shadow-md">
          <p className="text-[11px] font-bold tracking-wider uppercase text-[#E8913A]">
            {t.home.continueWhereYouLeftOff}
          </p>
          <div>
            <p className="font-serif-hero text-xl font-bold">
              {featuredSong?.title ?? t.home.noPublishedSongs}
            </p>
            <p className="text-xs text-white/75 mt-0.5">
              {featuredSong
                ? summarizeAudioTracks(featuredSong.files) || t.common.noAudio
                : t.home.waitForNewSongs}
            </p>
          </div>
          <div className="h-2 rounded-full bg-white/20 overflow-hidden">
            <div className="h-full w-1/3 bg-[#E8913A] rounded-full" />
          </div>
          <button
            type="button"
            disabled
            aria-disabled="true"
            title={t.home.studySoonTitle}
            className="w-full rounded-full bg-[#E8913A]/80 text-[#2B2118] font-bold py-3 px-4 text-sm flex items-center justify-center gap-2 cursor-not-allowed"
          >
            <Play className="w-4 h-4" />
            {t.home.continueStudying}
          </button>
        </div>

        <div className="coral-card p-4">
          <p className="text-xs text-[#6B5B4B] font-semibold">
            {t.home.nextPresentation}
          </p>
          <p className="text-base font-extrabold text-[#2B2118] mt-0.5">
            {data.currentPresentation?.name ?? t.home.noPresentation}
          </p>
        </div>

        <div className="rounded-2xl bg-[#F8E2C2] p-4 flex items-start gap-3">
          <Volume2 className="w-5 h-5 text-[#E07B2C] shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-[#2B2118]">
              {t.home.conductorNoteTitle}
            </p>
            <p className="text-xs text-[#2B2118]/90 mt-1">
              {data.choir.conductorNote || t.home.noConductorNote}
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="coral-card p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-serif-hero text-lg font-bold text-[#2B2118]">
              {t.home.newsTitle}
            </h2>
            <Link
              href="/repertorio"
              className="text-xs font-bold text-[#1F5236] hover:underline flex items-center gap-0.5"
            >
              {t.home.viewRepertoireShort}
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          {currentSongs.length === 0 ? (
            <p className="text-xs text-[#6B5B4B]">{t.repertoire.emptyTitle}</p>
          ) : (
            <ul className="divide-y divide-[#EADDCB]">
              {currentSongs.slice(0, 4).map((song, idx) => {
                const status = computeSongStatus(song);
                const badgeText =
                  idx === 0
                    ? t.repertoire.badgeNew
                    : status === "ready"
                      ? t.repertoire.badgeUpdated
                      : t.repertoire.statusNoAudio;

                return (
                  <li
                    key={song.id}
                    className="py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Music className="w-4 h-4 text-[#1F5236] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#2B2118] truncate">
                          {song.title}
                        </p>
                        <p className="text-xs text-[#6B5B4B] truncate">
                          {summarizeAudioTracks(song.files) || t.common.noAudio}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${
                        idx === 0
                          ? "bg-[#E07B2C] text-white"
                          : "bg-[#F8E2C2] text-[#2B2118]"
                      }`}
                    >
                      {badgeText}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Link href="/repertorio" className="coral-card p-4 hover:bg-[#F1E6D6]">
            <BookOpen className="w-5 h-5 text-[#1F5236] mb-2" />
            <p className="text-sm font-bold text-[#2B2118]">{t.nav.repertoire}</p>
            <p className="text-xs text-[#6B5B4B]">
              {t.home.allPresentationsSubtitle}
            </p>
          </Link>
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="coral-card p-4 text-left opacity-55 cursor-not-allowed"
          >
            <Mic className="w-5 h-5 text-[#E07B2C] mb-2" />
            <p className="text-sm font-bold text-[#2B2118]">{t.home.trainNow}</p>
            <p className="text-xs text-[#6B5B4B]">{t.nav.soon}</p>
          </button>
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="coral-card p-4 text-left opacity-55 cursor-not-allowed"
          >
            <Trophy className="w-5 h-5 text-[#E8913A] mb-2" />
            <p className="text-sm font-bold text-[#2B2118]">{t.nav.challenges}</p>
            <p className="text-xs text-[#6B5B4B]">{t.nav.soon}</p>
          </button>
        </div>
      </section>
    </div>
  );
}
