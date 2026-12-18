"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { findNextPresentation } from "@/shared/domain/services/home.service";
import { useI18n } from "@/client/i18n/use-i18n";
import {
  type ChoristerProfile,
  formatGreetingByHour,
  getChoristerProfile,
} from "@/client/presentation/lib/api-client";
import { localToday } from "@/client/presentation/lib/home-format";
import type { HomeData } from "@/client/presentation/hooks/use-home-data";
import {
  HomeChoristerNewsList,
  HomeChoristerNextCard,
  HomeChoristerNoticeCard,
} from "../molecules/HomeChoristerCards";

export function HomeChoristerView({ data }: { data: HomeData }) {
  const { t } = useI18n();
  const [profile, setProfile] = useState<ChoristerProfile>({});
  useEffect(() => setProfile(getChoristerProfile()), []);

  const name =
    data.choir.regenteName?.trim() || profile.name?.trim() || t.welcome.choristerFallback;
  const voice =
    (data.choir.voices ?? []).find((v) => v.id === profile.voiceId)?.name ?? profile.voiceName;

  return (
    <main className="mx-auto flex w-full max-w-[560px] flex-col gap-4 px-4 py-5 md:pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            data-testid="chorister-greeting"
            className="m-0 text-[24px] leading-[29px] font-semibold tracking-[-0.01em] text-[#111827]"
          >
            {t.home.hello.replace("{name}", name)}
          </h1>
          <p className="m-0 mt-0.5 text-[13px] leading-4 text-[#5F6672]">
            {formatGreetingByHour(t)}
          </p>
        </div>
        <Link
          href="/bem-vindo"
          className="inline-flex h-[38px] items-center gap-1.5 rounded-full border border-[#D1D5DB] bg-white px-3 text-[13px] font-semibold text-[#1F6B4A]"
        >
          <span>{voice ? `${t.home.myVoice}: ${voice}` : t.home.myVoice}</span>
          <ChevronDown className="h-3 w-3 shrink-0 stroke-[2.4]" aria-hidden="true" />
        </Link>
      </div>

      <HomeChoristerNextCard
        presentation={findNextPresentation(data.presentations, localToday())}
        songs={data.songs}
      />
      {data.activeNotice && <HomeChoristerNoticeCard text={data.activeNotice.text} />}
      <HomeChoristerNewsList news={data.news} />
    </main>
  );
}
