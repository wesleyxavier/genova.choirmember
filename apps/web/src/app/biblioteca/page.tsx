"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronRight, Plus, Search, Upload } from "lucide-react";
import { useUserRole } from "@/client/application/hooks/use-user-role";
import type { Presentation, Song } from "@/shared/domain/entities/choir";
import {
  computeSongStatus,
  getPresentationsForSong,
  normalizeSearchText,
} from "@/shared/domain/services/song.service";
import { useI18n } from "@/client/i18n/use-i18n";
import { fetchPresentations, fetchSongs } from "@/client/presentation/lib/api-client";
import {
  CollectionEmptyState,
  ListErrorState,
  ListSkeleton,
  SearchEmptyState,
} from "@/client/presentation/components/molecules/ListStateView";
import { ConductorGate } from "@/client/presentation/components/organisms/ConductorGate";
import { AppHeader } from "@/client/presentation/components/organisms/AppHeader";

type LibraryFilter = "all" | "ready" | "pending" | "draft";

function LibraryContent() {
  const { t } = useI18n();
  const [role, toggleRole] = useUserRole();
  const [songs, setSongs] = useState<Song[]>([]);
  const [presentations, setPresentations] = useState<Presentation[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<LibraryFilter>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [songsRes, presRes] = await Promise.all([
        fetchSongs(),
        fetchPresentations(),
      ]);
      setSongs(songsRes.songs);
      setPresentations(presRes.presentations);
    } catch {
      setError(t.states.errorDescription);
    } finally {
      setLoading(false);
    }
  }, [t.states.errorDescription]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filterCounts = useMemo(() => {
    let ready = 0;
    let pending = 0;
    let draft = 0;
    for (const song of songs) {
      const st = computeSongStatus(song);
      if (st === "ready") ready += 1;
      else if (st === "no_pdf" || st === "no_audio") pending += 1;
      else if (st === "draft") draft += 1;
    }
    return { all: songs.length, ready, pending, draft };
  }, [songs]);

  const filteredSongs = useMemo(() => {
    const q = normalizeSearchText(search);
    return songs.filter((song) => {
      if (q && !normalizeSearchText(song.title).includes(q)) return false;
      const st = computeSongStatus(song);
      if (filter === "ready") return st === "ready";
      if (filter === "pending") return st === "no_pdf" || st === "no_audio";
      if (filter === "draft") return st === "draft";
      return true;
    });
  }, [songs, search, filter]);

  function statusBadge(song: Song) {
    const st = computeSongStatus(song);
    if (st === "ready") {
      return {
        label: t.repertoire.statusReady,
        cls: "bg-[#EAF4EE] text-[#1F6B4A]",
      };
    }
    if (st === "no_pdf") {
      return {
        label: t.repertoire.statusNoPdf,
        cls: "bg-[#F1F2F1] text-[#4B5563]",
      };
    }
    if (st === "no_audio") {
      return {
        label: t.repertoire.statusNoAudio,
        cls: "bg-[#F1F2F1] text-[#4B5563]",
      };
    }
    return {
      label: t.repertoire.statusDraft,
      cls: "bg-[#EEF0EF] text-[#5F6672]",
    };
  }

  function songMaterialChips(song: Song) {
    const active = (song.files ?? []).filter((f) => f.active);
    const hasPdf = active.some((f) => f.type === "pdf");
    const hasS = active.some((f) => f.type === "audio" && f.label === "Soprano");
    const hasC = active.some((f) => f.type === "audio" && f.label === "Alto");
    const hasT = active.some((f) => f.type === "audio" && f.label === "Tenor");
    const hasB = active.some((f) => f.type === "audio" && f.label === "Bass");
    return [
      { label: "PDF", ok: hasPdf },
      { label: "S", ok: hasS },
      { label: "C", ok: hasC },
      { label: "T", ok: hasT },
      { label: "B", ok: hasB },
    ];
  }

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-12">
      <AppHeader active="library" role={role} onToggleRole={toggleRole} />

      <main className="mx-auto max-w-[1200px] px-4 sm:px-6 py-8 flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.01em] text-[#111827] leading-tight mb-1">
              {t.library.title}
            </h1>
            <p className="text-[14px] text-[#5F6672] m-0">{t.library.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/biblioteca/nova"
              data-testid="library-new-song"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-[18px] rounded-[10px] border border-[#D1D5DB] bg-white text-[#1F6B4A] text-[14px] font-semibold hover:bg-[#F6F7F6] transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{t.library.newSong}</span>
            </Link>
            <Link
              href="/importar"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-[18px] rounded-[10px] border border-[#2F7D5B] bg-[#2F7D5B] text-white text-[14px] font-semibold hover:bg-[#256649] transition-colors"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>{t.library.importFolder}</span>
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex-1 min-w-[260px] flex items-center gap-2.5 min-h-[44px] px-3.5 rounded-[10px] border border-[#D1D5DB] bg-white focus-within:ring-2 focus-within:ring-[#2F7D5B]">
            <Search className="w-4 h-4 text-[#5F6672] shrink-0" aria-hidden="true" />
            <span className="sr-only">{t.repertoire.searchPlaceholder}</span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.repertoire.searchPlaceholder}
              aria-label={t.repertoire.searchPlaceholder}
              data-testid="library-search"
              className="flex-1 border-0 outline-none text-[14px] bg-transparent text-[#111827] placeholder:text-[#5F6672]"
            />
          </label>

          <div role="group" aria-label={t.library.title} className="flex flex-wrap items-center gap-2">
            {(
              [
                ["all", t.library.filterAll, filterCounts.all],
                ["ready", t.library.filterReady, filterCounts.ready],
                ["pending", t.library.filterPending, filterCounts.pending],
                ["draft", t.library.filterDraft, filterCounts.draft],
              ] as [LibraryFilter, string, number][]
            ).map(([key, label, count]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`min-h-[40px] rounded-full px-3.5 text-[13px] transition-colors ${
                  filter === key
                    ? "border border-[#2F7D5B] bg-[#2F7D5B] text-white font-semibold"
                    : "border border-[#D1D5DB] bg-white text-[#111827] font-medium hover:bg-[#F6F7F6]"
                }`}
              >
                {label} · {count}
              </button>
            ))}
          </div>
        </div>

        {loading && <ListSkeleton count={4} />}

        {!loading && error && (
          <ListErrorState message={error} onRetry={() => void loadData()} />
        )}

        {!loading && !error && songs.length === 0 && (
          <CollectionEmptyState
            title={t.library.emptyTitle}
            description={t.library.emptyDescription}
            action={
              <Link
                href="/biblioteca/nova"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-[18px] rounded-[10px] border border-[#2F7D5B] bg-[#2F7D5B] text-white text-[14px] font-semibold"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{t.library.newSong}</span>
              </Link>
            }
          />
        )}

        {!loading && !error && songs.length > 0 && filteredSongs.length === 0 && (
          <SearchEmptyState
            onClear={() => {
              setSearch("");
              setFilter("all");
            }}
          />
        )}

        {!loading && !error && filteredSongs.length > 0 && (
          <div
            className="bg-white border border-[#E5E7E6] rounded-[16px] overflow-x-auto"
            data-testid="library-list"
          >
            <table className="w-full min-w-[680px] border-collapse text-[14px]">
              <thead>
                <tr className="text-left text-[#5F6672] text-[12px] uppercase tracking-[0.05em]">
                  <th className="py-3.5 px-5 font-semibold border-b border-[#EEF0EF]">
                    {t.manage.songTitle}
                  </th>
                  <th className="py-3.5 px-3 font-semibold border-b border-[#EEF0EF]">
                    {t.library.pdfSection}
                  </th>
                  <th className="py-3.5 px-3 font-semibold border-b border-[#EEF0EF]">
                    {t.presentations.title}
                  </th>
                  <th className="py-3.5 px-3 font-semibold border-b border-[#EEF0EF]">
                    {t.manage.presentationStatus}
                  </th>
                  <th className="py-3.5 px-5 font-semibold border-b border-[#EEF0EF] text-right">
                    <span className="sr-only">{t.common.open}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredSongs.map((song) => {
                  const badge = statusBadge(song);
                  const chips = songMaterialChips(song);
                  return (
                    <tr key={song.id} className="hover:bg-[#FAFAFA] transition-colors">
                      <td className="py-3.5 px-5 border-b border-[#F3F4F3]">
                        <Link
                          href={`/biblioteca/${song.id}`}
                          className="font-semibold text-[#111827] hover:text-[#1F6B4A]"
                        >
                          {song.title}
                        </Link>
                      </td>
                      <td className="py-3.5 px-3 border-b border-[#F3F4F3]">
                        <div className="flex flex-wrap gap-1">
                          {chips.map((c) => (
                            <span
                              key={c.label}
                              className={`px-[7px] py-[2px] rounded-[6px] text-[12px] font-semibold ${
                                c.ok
                                  ? "bg-[#EAF4EE] text-[#1F6B4A]"
                                  : "bg-[#F1F2F1] text-[#4B5563]"
                              }`}
                            >
                              {c.label}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 border-b border-[#F3F4F3] text-[#374151]">
                        {(() => {
                          const linked = getPresentationsForSong(song, presentations);
                          return linked.length > 0
                            ? linked.map((p) => p.name).join(", ")
                            : "—";
                        })()}
                      </td>
                      <td className="py-3.5 px-3 border-b border-[#F3F4F3]">
                        <span
                          className={`inline-flex items-center px-2.5 py-[3px] rounded-full text-[12px] font-semibold whitespace-nowrap ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 border-b border-[#F3F4F3] text-right">
                        <Link
                          href={`/biblioteca/${song.id}`}
                          aria-label={`${t.common.open} ${song.title}`}
                          className="inline-flex items-center justify-center w-9 h-9 rounded-[8px] border border-[#D1D5DB] bg-white text-[#1F6B4A] hover:bg-[#EAF4EE]"
                        >
                          <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}

export default function LibraryPage() {
  return (
    <ConductorGate>
      <LibraryContent />
    </ConductorGate>
  );
}
