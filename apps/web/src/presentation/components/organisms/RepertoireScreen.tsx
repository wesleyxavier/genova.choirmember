"use client";

import { useEffect, useMemo, useState } from "react";
import type { RepertoireDataDto } from "@/application/use-cases/repertoire/list-repertoire.usecase";
import { listRepertoireUseCase } from "@/di/container";
import { useI18n } from "@/i18n/use-i18n";
import { DEFAULT_CHOIR_SLUG } from "@/infrastructure/config/env";
import { Input } from "../atoms/Input";
import { EmptyState } from "../molecules/EmptyState";
import { SongCard } from "../molecules/SongCard";

export function RepertoireScreen() {
  const { t } = useI18n();
  const [data, setData] = useState<RepertoireDataDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedPresentationId, setSelectedPresentationId] = useState<string>("all");

  useEffect(() => {
    let active = true;
    listRepertoireUseCase
      .execute(DEFAULT_CHOIR_SLUG, true)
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

  const filteredSongs = useMemo(() => {
    if (!data) return [];
    const byPresentation =
      selectedPresentationId === "all"
        ? data.songs
        : data.songs.filter((s) => s.presentationId === selectedPresentationId);
    return listRepertoireUseCase.filterByTitle(byPresentation, search);
  }, [data, selectedPresentationId, search]);

  if (loading) {
    return <p className="py-10 text-center text-sm text-slate-500">{t.common.loading}</p>;
  }

  const presentationMap = new Map(
    (data?.presentations ?? []).map((p) => [p.id, p.name])
  );

  return (
    <div className="flex flex-col gap-5 pb-20 md:pb-8">
      <h1 className="text-2xl font-extrabold text-slate-900">{t.repertoire.title}</h1>

      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.repertoire.searchPlaceholder}
          aria-label={t.common.search}
        />
        <select
          value={selectedPresentationId}
          onChange={(e) => setSelectedPresentationId(e.target.value)}
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          aria-label={t.repertoire.allPresentations}
        >
          <option value="all">{t.repertoire.allPresentations}</option>
          {(data?.presentations ?? []).map((pres) => (
            <option key={pres.id} value={pres.id}>
              {pres.name}
            </option>
          ))}
        </select>
      </div>

      {filteredSongs.length === 0 ? (
        <EmptyState title={t.repertoire.emptyTitle} description={t.repertoire.emptyDescription} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {filteredSongs.map((song) => (
            <SongCard
              key={song.id}
              song={song}
              presentationName={presentationMap.get(song.presentationId)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
