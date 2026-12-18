"use client";

import Link from "next/link";
import type { Presentation, Song } from "@/shared/domain/entities/choir";
import { listPresentationSongs } from "@/shared/domain/services/home.service";
import type { NewsKind } from "@/shared/domain/services/song-news.service";
import { useI18n } from "@/client/i18n/use-i18n";
import { formatShortDay, formatSongCount } from "@/client/presentation/lib/home-format";

export function HomeChoristerNextCard({
  presentation,
  songs,
}: {
  presentation: Presentation | null;
  songs: Song[];
}) {
  const { t, locale } = useI18n();

  if (!presentation) {
    return (
      <section
        data-testid="home-no-next-presentation"
        className="rounded-[16px] border border-[#E5E7E6] bg-white p-[18px] text-[14px] text-[#5F6672]"
      >
        {t.home.noNextPresentation}
      </section>
    );
  }

  const subtitle = [
    presentation.date ? formatShortDay(presentation.date, locale) : null,
    presentation.time || null,
    formatSongCount(listPresentationSongs(presentation, songs).length, t.home),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link
      href={`/apresentacoes/${encodeURIComponent(presentation.id)}`}
      data-testid="home-next-presentation"
      className="block rounded-[16px] bg-[#2F7D5B] p-[18px]"
    >
      <p className="m-0 mb-1.5 text-[12px] leading-[15px] font-semibold uppercase tracking-[0.06em] text-[#D7E5DC]">
        {t.home.nextPresentation}
      </p>
      <h2 className="m-0 mb-1 text-[22px] leading-[26px] font-semibold tracking-[-0.01em] text-white">
        {presentation.name}
      </h2>
      <p className="m-0 text-[13px] leading-4 text-[#D7E5DC]">{subtitle}</p>
    </Link>
  );
}

export function HomeChoristerNoticeCard({ text }: { text: string }) {
  const { t } = useI18n();
  return (
    <section className="rounded-[16px] border border-[#E5E7E6] bg-white px-4 py-3.5">
      <p className="m-0 mb-1 text-[13px] leading-4 font-bold text-[#4B5563]">
        {t.home.conductorNoteTitle}
      </p>
      <p
        data-testid="home-notice-text"
        className="m-0 whitespace-pre-line text-[14px] leading-[21px] text-[#374151]"
      >
        {text}
      </p>
    </section>
  );
}

export function HomeChoristerNewsList({
  news,
}: {
  news: Array<{ song: Song; kind: NewsKind }>;
}) {
  const { t } = useI18n();
  return (
    <section data-testid="home-news">
      <h2 className="m-0 mb-2 text-[16px] leading-5 font-semibold tracking-[-0.01em] text-[#111827]">
        {t.home.newsTitle}
      </h2>
      {news.length === 0 ? (
        <p className="m-0 text-[13px] text-[#5F6672]">{t.home.noNews}</p>
      ) : (
        <ul className="m-0 list-none rounded-[14px] border border-[#E5E7E6] bg-white p-0">
          {news.map(({ song, kind }) => (
            <li key={song.id} className="border-b border-[#F3F4F3] last:border-b-0">
              <Link
                href={`/repertorio?musica=${encodeURIComponent(song.id)}`}
                className="flex h-[46px] items-center justify-between gap-3 px-3.5"
              >
                <span className="min-w-0 text-[14px] leading-[17px] font-semibold text-[#111827]">
                  {song.title}
                </span>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-[3px] text-[12px] leading-[15px] font-semibold ${
                    kind === "new" ? "bg-[#2F7D5B] text-white" : "bg-[#EAF4EE] text-[#1F6B4A]"
                  }`}
                >
                  {kind === "new" ? t.repertoire.badgeNew : t.home.audioUpdated}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
