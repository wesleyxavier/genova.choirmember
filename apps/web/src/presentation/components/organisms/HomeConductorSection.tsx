"use client";

import Link from "next/link";
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  ChevronRight,
  Copy,
  Mic,
  Music,
  Play,
  Plus,
  Star,
  Trophy,
  Users,
  Volume2,
} from "lucide-react";
import type { HomeDataDto } from "@/application/use-cases/home/load-home.usecase";
import type { Song } from "@/domain/entities/choir";
import { type SongStatus, summarizeAudioTracks } from "@/domain/services/song.service";
import { useI18n } from "@/i18n/use-i18n";

export interface HomeConductorSectionProps {
  data: HomeDataDto;
  featuredSong: Song | null;
  readyCount: number;
  totalCurrentSongs: number;
  onCopyLink: () => void;
}

export function HomeConductorSection({
  data,
  featuredSong,
  readyCount,
  totalCurrentSongs,
  onCopyLink,
}: HomeConductorSectionProps) {
  const { t } = useI18n();

  function formatPendingStatus(status: Exclude<SongStatus, "ready">): string {
    if (status === "no_pdf") return t.repertoire.statusNoPdf;
    if (status === "no_audio") return t.repertoire.statusNoAudio;
    return t.repertoire.statusDraft;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      <section className="space-y-4">
        <h2 className="font-serif-hero text-xl font-bold text-[#2B2118]">
          {t.home.yourChoir}
        </h2>

        <div className="coral-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs text-[#6B5B4B] font-semibold">
              {t.home.nextPresentation}
            </p>
            <p className="text-lg font-extrabold text-[#2B2118]">
              {data.currentPresentation?.name ?? t.home.noPresentation}
            </p>
            {data.currentPresentation && (
              <p className="text-xs text-[#6B5B4B] mt-0.5">
                {readyCount}/{totalCurrentSongs} {t.home.songsReady}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onCopyLink}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#EADDCB] bg-[#FCF8F2] text-sm font-bold text-[#2B2118] hover:bg-[#F1E6D6]"
          >
            <Copy className="w-4 h-4" />
            {t.home.copyLink}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-[#E5EFE8] p-4 text-center">
            <p className="text-2xl font-extrabold text-[#1F5236]">
              {data.publishedSongs.length}
            </p>
            <p className="text-xs text-[#2B2118]">{t.home.publishedSongsCount}</p>
          </div>
          <div className="rounded-2xl bg-[#F8E2C2] p-4 text-center">
            <p className="text-2xl font-extrabold text-[#2B2118]">
              {data.presentations.length}
            </p>
            <p className="text-xs text-[#2B2118]">{t.home.presentationsCount}</p>
          </div>
          <div className="rounded-2xl bg-[#E5EFE8] p-4 text-center">
            <p className="text-2xl font-extrabold text-[#1F5236]">
              {data.pendingSongs.length}
            </p>
            <p className="text-xs text-[#2B2118]">{t.home.pendingCount}</p>
          </div>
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

        <div className="coral-card p-4">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-4 h-4 text-[#E07B2C]" />
            <h3 className="font-bold text-sm text-[#2B2118]">
              {t.home.needsAttention}
            </h3>
          </div>
          {data.pendingSongs.length === 0 ? (
            <p className="text-xs text-[#6B5B4B]">{t.home.allReady}</p>
          ) : (
            <ul className="divide-y divide-[#EADDCB]">
              {data.pendingSongs.map((item) => (
                <li key={item.songId}>
                  <Link
                    href={`/gerenciar?musica=${item.songId}`}
                    className="flex items-center justify-between py-2.5 hover:bg-[#F8F1E6] rounded-lg px-2 transition-colors"
                  >
                    <span className="flex items-center gap-2 text-sm font-semibold text-[#2B2118]">
                      <Music className="w-4 h-4 text-[#1F5236]" />
                      {item.title}
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#F8E2C2] text-[#2B2118]">
                        {formatPendingStatus(item.status)}
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#6B5B4B]" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <Link
            href="/gerenciar?novo=1"
            className="rounded-2xl bg-[#F6E0BF] p-3 flex flex-col items-center justify-center gap-1.5 text-center hover:brightness-95"
          >
            <Plus className="w-5 h-5 text-[#1F5236]" />
            <span className="text-xs font-bold text-[#2B2118]">
              {t.home.newSongShort}
            </span>
          </Link>
          <Link
            href="/repertorio"
            className="rounded-2xl bg-[#F6E0BF] p-3 flex flex-col items-center justify-center gap-1.5 text-center hover:brightness-95"
          >
            <Music className="w-5 h-5 text-[#1F5236]" />
            <span className="text-xs font-bold text-[#2B2118]">
              {t.nav.repertoire}
            </span>
          </Link>
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="relative rounded-2xl bg-[#F6E0BF]/60 p-3 flex flex-col items-center justify-center gap-1.5 text-center opacity-60 cursor-not-allowed"
          >
            <span className="absolute -top-2 right-2 bg-[#2B2118] text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
              {t.home.stage3Badge}
            </span>
            <Users className="w-5 h-5 text-[#1F5236]" />
            <span className="text-xs font-bold text-[#2B2118]">
              {t.home.inviteMembers}
            </span>
          </button>
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="rounded-2xl bg-[#F6E0BF]/60 p-3 flex flex-col items-center justify-center gap-1.5 text-center opacity-60 cursor-not-allowed"
          >
            <BarChart3 className="w-5 h-5 text-[#1F5236]" />
            <span className="text-xs font-bold text-[#2B2118]">
              {t.home.statistics}
            </span>
          </button>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-serif-hero text-xl font-bold text-[#2B2118]">
          {t.home.yourRehearsal}
        </h2>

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
                : t.home.registerSongsHint}
            </p>
          </div>
          <div className="h-2 rounded-full bg-white/20 overflow-hidden">
            <div className="h-full w-1/3 bg-[#E8913A] rounded-full" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled
              aria-disabled="true"
              title={t.home.studySoonTitle}
              className="rounded-full bg-[#E8913A]/70 text-[#2B2118] font-bold py-2.5 px-4 text-sm flex items-center justify-center gap-2 cursor-not-allowed"
            >
              <Play className="w-4 h-4" />
              {t.home.study}
            </button>
            <button
              type="button"
              disabled
              aria-disabled="true"
              title={t.nav.soon}
              className="rounded-full border border-white/30 text-white/60 font-bold py-2.5 px-4 text-sm flex items-center justify-center gap-2 cursor-not-allowed"
            >
              <Mic className="w-4 h-4" />
              {t.home.trainNow}
            </button>
          </div>
        </div>

        <div className="coral-card p-4 flex items-center gap-3 opacity-60">
          <div className="w-10 h-10 rounded-full bg-[#F8E2C2] flex items-center justify-center shrink-0">
            <Star className="w-5 h-5 text-[#E07B2C]" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold text-[#2B2118]">
              {t.home.pitchTrainingTitle}
            </p>
            <p className="text-xs text-[#6B5B4B]">{t.home.pitchTrainingSoon}</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Link
            href="/repertorio"
            className="coral-card p-3 flex flex-col items-center justify-center gap-1.5 text-center hover:bg-[#F1E6D6]"
          >
            <BookOpen className="w-5 h-5 text-[#1F5236]" />
            <span className="text-xs font-bold text-[#2B2118]">
              {t.home.studyRepertoire}
            </span>
          </Link>
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="coral-card p-3 flex flex-col items-center justify-center gap-1.5 text-center opacity-55 cursor-not-allowed"
          >
            <Mic className="w-5 h-5 text-[#E07B2C]" />
            <span className="text-xs font-bold text-[#2B2118]">
              {t.home.trainPitch}
            </span>
          </button>
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="coral-card p-3 flex flex-col items-center justify-center gap-1.5 text-center opacity-55 cursor-not-allowed"
          >
            <Trophy className="w-5 h-5 text-[#E8913A]" />
            <span className="text-xs font-bold text-[#2B2118]">
              {t.nav.challenges}
            </span>
          </button>
        </div>
      </section>
    </div>
  );
}
