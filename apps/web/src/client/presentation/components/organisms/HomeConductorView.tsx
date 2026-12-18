"use client";

import Link from "next/link";
import { useState } from "react";
import { Download } from "lucide-react";
import { findNextPresentation } from "@/shared/domain/services/home.service";
import { useI18n } from "@/client/i18n/use-i18n";
import { formatGreetingByHour } from "@/client/presentation/lib/api-client";
import { formatLongDay, localToday } from "@/client/presentation/lib/home-format";
import type { HomeData } from "@/client/presentation/hooks/use-home-data";
import { HomeConductorAside } from "../molecules/HomeConductorAside";
import { HomeNextPresentationCard } from "../molecules/HomeNextPresentationCard";
import { PresentationFormModal } from "./PresentationFormModal";

const BUTTON =
  "inline-flex h-[46px] items-center justify-center gap-2 rounded-[10px] px-[18px] text-[14px] font-semibold";

export function HomeConductorView({
  data,
  onChanged,
}: {
  data: HomeData;
  onChanged: () => void;
}) {
  const { t, locale } = useI18n();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const next = findNextPresentation(data.presentations, localToday());
  const name = data.choir.regenteName?.trim() || t.welcome.conductorFallback;
  const empty = data.presentations.length === 0;

  return (
    <main className="mx-auto flex max-w-[1248px] flex-col gap-6 px-4 pt-6 pb-12 md:px-6 md:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="m-0 mb-1 text-[14px] leading-[17px] text-[#5F6672]">
            {formatLongDay(new Date(), locale)}
          </p>
          <h1
            data-testid="conductor-greeting"
            className="m-0 text-[28px] leading-[39px] font-semibold tracking-[-0.01em] text-[#111827] sm:text-[32px]"
          >
            {`${formatGreetingByHour(t)}, ${name}`}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setCreating(true)}
            className={`${BUTTON} border border-[#D1D5DB] bg-white text-[#1F6B4A]`}
          >
            {empty ? t.home.createFirstPresentation : t.presentations.newPresentation}
          </button>
          <Link href="/importar" className={`${BUTTON} bg-[#2F7D5B] text-white`}>
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{t.home.importFolder}</span>
          </Link>
        </div>
      </div>

      {error && (
        <p role="alert" className="m-0 text-[14px] text-[#B71C1C]">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340.3px]">
        {next ? (
          <HomeNextPresentationCard
            presentation={next}
            songs={data.songs}
            voices={data.choir.voices ?? []}
          />
        ) : (
          <section
            data-testid="home-no-next-presentation"
            className="min-w-0 rounded-[16px] border border-[#E5E7E6] bg-white p-6"
          >
            <h2 className="m-0 mb-1.5 text-[18px] font-semibold text-[#111827]">
              {empty ? t.home.emptyTitle : t.home.noNextPresentation}
            </h2>
            {empty && (
              <p className="m-0 text-[14px] text-[#5F6672]">{t.home.emptyDescription}</p>
            )}
          </section>
        )}
        <HomeConductorAside data={data} next={next} />
      </div>

      {creating && (
        <PresentationFormModal
          editing={null}
          nextOrder={data.presentations.length + 1}
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            setError(null);
            onChanged();
          }}
          onError={(message) => {
            setCreating(false);
            setError(message);
          }}
        />
      )}
    </main>
  );
}
