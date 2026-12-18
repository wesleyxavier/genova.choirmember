"use client";

import Link from "next/link";
import type { Presentation } from "@/shared/domain/entities/choir";
import { computeSongMaterial, listPresentationSongs } from "@/shared/domain/services/home.service";
import { useI18n } from "@/client/i18n/use-i18n";
import { formatStorageSize } from "@/client/presentation/lib/home-format";
import type { HomeData } from "@/client/presentation/hooks/use-home-data";

const CARD = "rounded-[16px] border border-[#E5E7E6] bg-white px-6 py-5";
const TITLE =
  "m-0 text-[18px] leading-[21px] font-semibold tracking-[-0.01em] text-[#111827]";

export function HomeConductorAside({
  data,
  next,
}: {
  data: HomeData;
  next: Presentation | null;
}) {
  const { t, locale } = useI18n();
  const list = new Intl.ListFormat(locale, { style: "long", type: "conjunction" });
  const missing = (next ? listPresentationSongs(next, data.songs) : []).flatMap((song) => {
    const material = computeSongMaterial(song, data.choir.voices ?? []);
    if (material.complete) return [];
    const items = [
      ...(material.hasPdf ? [] : [t.common.pdf]),
      ...material.missingVoices.map((v) => v.name),
    ];
    return [{ song, detail: t.home.missingMaterial.replace("{items}", list.format(items)) }];
  });

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {missing.length > 0 && (
        <section data-testid="home-missing-material" className={CARD}>
          <h2 className={`${TITLE} mb-3`}>{t.home.missingTitle}</h2>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {missing.map(({ song, detail }) => (
              <li key={song.id} className="border-b border-[#EEF0EF] last:border-b-0">
                <Link
                  href={`/biblioteca/${encodeURIComponent(song.id)}`}
                  className="flex justify-between gap-3 py-2.5 text-[14px] leading-[17px]"
                >
                  <span className="font-semibold text-[#111827]">{song.title}</span>
                  <span className="text-right text-[#4B5563]">{detail}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={CARD}>
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className={TITLE}>{t.home.conductorNoticeTitle}</h2>
          <Link href="/recados" className="text-[13px] leading-4 font-semibold text-[#1F6B4A]">
            {t.home.edit}
          </Link>
        </div>
        <p
          data-testid="home-notice-text"
          className="m-0 whitespace-pre-line text-[14px] leading-[21.7px] text-[#374151]"
        >
          {data.activeNotice?.text ?? t.home.noConductorNote}
        </p>
      </section>

      <section data-testid="storage-usage-card" className={CARD}>
        <div className="mb-2.5 flex items-baseline justify-between gap-3">
          <h2 className={TITLE}>{t.home.storageTitle}</h2>
          <span className="text-[13px] leading-4 text-[#5F6672]">{t.home.storageProvider}</span>
        </div>
        {data.storageBytes !== null && (
          <div
            role="progressbar"
            aria-label={t.home.storageTitle}
            aria-valuemin={0}
            aria-valuemax={300}
            aria-valuenow={Math.min(100, Math.round((data.storageBytes / (300 * 1024 * 1024)) * 100))}
            className="mb-2 h-2 overflow-hidden rounded-full bg-[#EEF0EF]"
          >
            <div
              className="h-full bg-[#2F7D5B]"
              style={{
                width: `${Math.min(100, Math.round((data.storageBytes / (300 * 1024 * 1024)) * 100))}%`,
              }}
            />
          </div>
        )}
        <p className="m-0 text-[13px] leading-4 text-[#5F6672]">
          {data.storageBytes === null
            ? t.states.errorDescription
            : t.home.storageInUse.replace("{size}", formatStorageSize(data.storageBytes, locale))}
        </p>
      </section>
    </div>
  );
}
