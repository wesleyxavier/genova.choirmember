"use client";

import React, { useState } from "react";
import { ChevronDown, Folder, Music, Plus, Trash2 } from "lucide-react";
import type { Presentation, Song } from "@/shared/domain/entities/choir";
import { computeSongStatus, type SongStatus } from "@/shared/domain/services/song.service";
import { useI18n } from "@/client/i18n/use-i18n";
import {
  ManagePresentationForm,
  type ManagePresentationFormProps,
} from "./ManagePresentationForm";

export interface ManageAccordionProps {
  presentations: Presentation[];
  songs: Song[];
  selectedSongId: string | null;
  isNewSong: boolean;
  onSelectSong: (song: Song) => void;
  onNewSong: () => void;
  onDeleteSong: (songId: string) => void;
  presentationFormProps?: ManagePresentationFormProps;
}

export function ManageAccordion({
  presentations,
  songs,
  selectedSongId,
  isNewSong,
  onSelectSong,
  onNewSong,
  onDeleteSong,
  presentationFormProps,
}: ManageAccordionProps) {
  const { t } = useI18n();
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});

  function togglePresentation(id: string) {
    setCollapsedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function statusLabel(status: SongStatus): string {
    switch (status) {
      case "ready":
        return t.repertoire.statusReady;
      case "no_pdf":
        return t.repertoire.statusNoPdf;
      case "no_audio":
        return t.repertoire.statusNoAudio;
      default:
        return t.repertoire.statusDraft;
    }
  }

  return (
    <section className="lg:col-span-5 coral-card p-4 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-serif-hero text-xl font-bold text-[#111827]">
          {t.repertoire.title}
        </h2>
        <button
          type="button"
          onClick={onNewSong}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#E07B2C] text-white text-xs font-bold px-3.5 py-2 hover:brightness-95"
        >
          <Plus className="w-4 h-4" />
          {t.manage.newSong}
        </button>
      </div>

      <div className="space-y-3">
        {presentations.map((pres) => {
          const presSongs = songs.filter(
            (s) =>
              (pres.songs ?? []).some((ref) => ref.songId === s.id) ||
              s.presentationId === pres.id
          );
          const isCollapsed = Boolean(collapsedIds[pres.id]);
          return (
            <div
              key={pres.id}
              className="rounded-2xl border border-[#E5E7E6] bg-[#F6F7F6] p-3"
            >
              <button
                type="button"
                onClick={() => togglePresentation(pres.id)}
                className="w-full flex items-center justify-between mb-2 text-left"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Folder className="w-4 h-4 text-[#E07B2C] shrink-0" />
                  <span className="font-bold text-sm text-[#111827] truncate">
                    {pres.name}
                  </span>
                  <span className="text-[11px] text-[#4B5563] shrink-0">
                    {presSongs.length}{" "}
                    {presSongs.length === 1
                      ? t.manage.songCountSingular
                      : t.manage.songCountPlural}
                  </span>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#4B5563] shrink-0 transition-transform ${
                    isCollapsed ? "-rotate-90" : ""
                  }`}
                />
              </button>

              {!isCollapsed && (
                <div className="space-y-1.5">
                  {presSongs.map((song) => {
                    const active = !isNewSong && selectedSongId === song.id;
                    const status = computeSongStatus(song);
                    return (
                      <div
                        key={song.id}
                        className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 transition ${
                          active
                            ? "bg-[#1F6B4A] text-white"
                            : "hover:bg-[#EEF0EF] text-[#111827]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectSong(song)}
                          className="flex-1 flex items-center justify-between gap-2 text-left text-xs font-bold min-w-0"
                        >
                          <span className="flex items-center gap-2 truncate">
                            <Music className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{song.title}</span>
                          </span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full shrink-0 ${
                              status === "ready"
                                ? "bg-[#EAF4EE] text-[#1F6B4A]"
                                : "bg-[#F8E2C2] text-[#111827]"
                            }`}
                          >
                            {statusLabel(status)}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSong(song.id)}
                          className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold border transition ${
                            active
                              ? "border-white/30 text-white hover:bg-white/15"
                              : "border-[#B83B35]/30 text-[#B83B35] hover:bg-[#B83B35]/10"
                          }`}
                        >
                          <Trash2 className="w-3 h-3" />
                          {t.common.delete}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {presentationFormProps && (
        <ManagePresentationForm {...presentationFormProps} />
      )}
    </section>
  );
}
