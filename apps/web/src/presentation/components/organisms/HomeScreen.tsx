"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useUserRole } from "@/application/hooks/use-user-role";
import type { HomeDataDto } from "@/application/use-cases/home/load-home.usecase";
import { loadHomeUseCase } from "@/di/container";
import { computeSongStatus } from "@/domain/services/song.service";
import { useI18n } from "@/i18n/use-i18n";
import { DEFAULT_CHOIR_SLUG } from "@/infrastructure/config/env";
import { Badge } from "../atoms/Badge";
import { Button } from "../atoms/Button";
import { Card } from "../atoms/Card";
import { EmptyState } from "../molecules/EmptyState";
import { PresentationCard } from "../molecules/PresentationCard";
import { SongCard } from "../molecules/SongCard";

export function HomeScreen() {
  const { t } = useI18n();
  const [role] = useUserRole();
  const [data, setData] = useState<HomeDataDto | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    loadHomeUseCase
      .execute(DEFAULT_CHOIR_SLUG)
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <p className="py-10 text-center text-sm text-slate-500">{t.common.loading}</p>;
  }

  if (!data) {
    return <EmptyState title={t.home.noPresentation} />;
  }

  const currentSongs = data.currentPresentation
    ? data.publishedSongs.filter((s) => s.presentationId === data.currentPresentation?.id)
    : data.publishedSongs;
  const readyCount = currentSongs.filter((s) => computeSongStatus(s) === "ready").length;

  return (
    <div className="flex flex-col gap-6 pb-20 md:pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{data.choir.name}</h1>
          <p className="text-sm text-slate-600">{t.home.greeting}</p>
        </div>
        <Link href="/repertorio">
          <Button>{t.home.trainNow}</Button>
        </Link>
      </div>

      <Card className="border-amber-200 bg-amber-50/60">
        <h2 className="text-xs font-bold uppercase tracking-wide text-amber-800">
          {t.home.conductorNoteTitle}
        </h2>
        <p className="mt-1 text-sm text-slate-800">
          {data.choir.conductorNote || t.home.noConductorNote}
        </p>
      </Card>

      {data.currentPresentation ? (
        <PresentationCard
          presentation={data.currentPresentation}
          readyCount={readyCount}
          totalCount={currentSongs.length}
        />
      ) : (
        <EmptyState title={t.home.noPresentation} />
      )}

      {role === "conductor" && (
        <Card className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">{t.home.needsAttention}</h2>
            <Badge variant={data.pendingSongs.length > 0 ? "warning" : "success"}>
              {data.pendingSongs.length}
            </Badge>
          </div>
          {data.pendingSongs.length === 0 ? (
            <p className="text-sm text-slate-600">{t.home.allReady}</p>
          ) : (
            <ul className="flex flex-col gap-1 text-sm text-slate-700">
              {data.pendingSongs.map((p) => (
                <li key={p.songId} className="flex items-center justify-between">
                  <span>{p.title}</span>
                  <Badge variant="warning">
                    {p.status === "no_pdf"
                      ? t.repertoire.statusNoPdf
                      : p.status === "no_audio"
                        ? t.repertoire.statusNoAudio
                        : t.repertoire.statusDraft}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">{t.home.recentSongs}</h2>
          <Link href="/repertorio" className="text-xs font-semibold text-indigo-600 hover:underline">
            {t.home.viewAllRepertoire}
          </Link>
        </div>
        {currentSongs.length === 0 ? (
          <EmptyState title={t.repertoire.emptyTitle} description={t.repertoire.emptyDescription} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {currentSongs.slice(0, 4).map((song) => (
              <SongCard key={song.id} song={song} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
