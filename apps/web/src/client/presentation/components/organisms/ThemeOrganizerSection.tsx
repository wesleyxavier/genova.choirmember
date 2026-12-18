"use client";

import { FolderKanban, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { linkSongsToPresentationUseCase } from "@/client/di/container";
import type { Presentation, Song } from "@/shared/domain/entities/choir";
import { DomainError } from "@/shared/domain/errors/domain.error";
import { useI18n } from "@/client/i18n/use-i18n";

export interface ThemeOrganizerSectionProps {
  presentations: Presentation[];
  songs: Song[];
  onSaved: () => Promise<void> | void;
  onFeedback: (feedback: { type: "success" | "error"; message: string }) => void;
  onPullNewSong?: () => void;
}

export function ThemeOrganizerSection({
  presentations,
  songs,
  onSaved,
  onFeedback,
  onPullNewSong,
}: ThemeOrganizerSectionProps) {
  const { t } = useI18n();
  const [targetPresentationId, setTargetPresentationId] = useState(
    presentations[0]?.id ?? ""
  );
  const [checkedSongIds, setCheckedSongIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!targetPresentationId && presentations[0]?.id) {
      setTargetPresentationId(presentations[0].id);
    }
  }, [presentations, targetPresentationId]);

  useEffect(() => {
    if (!targetPresentationId) {
      setCheckedSongIds([]);
      return;
    }
    setCheckedSongIds(
      songs
        .filter((song) => song.presentationId === targetPresentationId)
        .map((song) => song.id)
    );
  }, [targetPresentationId, songs]);

  function toggleSong(songId: string) {
    setCheckedSongIds((prev) =>
      prev.includes(songId)
        ? prev.filter((id) => id !== songId)
        : [...prev, songId]
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!targetPresentationId || checkedSongIds.length === 0 || saving) return;
    setSaving(true);
    try {
      await linkSongsToPresentationUseCase.execute({
        targetPresentationId,
        songIds: checkedSongIds,
      });
      onFeedback({ type: "success", message: t.themeOrganizer.linksSaved });
      await onSaved();
    } catch (err) {
      onFeedback({
        type: "error",
        message: err instanceof DomainError ? err.message : t.manage.feedbackError,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="coral-card p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-full bg-[#EAF4EE] flex items-center justify-center shrink-0">
            <FolderKanban className="w-4 h-4 text-[#1F6B4A]" />
          </div>
          <div>
            <h2 className="font-bold text-base text-[#111827]">
              {t.themeOrganizer.title}
            </h2>
            <p className="text-xs text-[#4B5563]">{t.themeOrganizer.subtitle}</p>
          </div>
        </div>
        {onPullNewSong && (
          <button
            type="button"
            onClick={onPullNewSong}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#E07B2C] px-3.5 py-1.5 text-xs font-bold text-white hover:brightness-95 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            {t.manage.pullNewSong}
          </button>
        )}
      </div>

      {presentations.length === 0 ? (
        <p className="text-xs text-[#4B5563]">
          {t.themeOrganizer.noThemesAvailable}
        </p>
      ) : songs.length === 0 ? (
        <p className="text-xs text-[#4B5563]">
          {t.themeOrganizer.noSongsAvailable}
        </p>
      ) : (
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div>
            <label
              htmlFor="theme-organizer-select"
              className="text-xs font-bold text-[#111827] block mb-1"
            >
              {t.themeOrganizer.targetThemeLabel}
            </label>
            <select
              id="theme-organizer-select"
              value={targetPresentationId}
              onChange={(e) => setTargetPresentationId(e.target.value)}
              className="w-full md:w-80 rounded-xl border border-[#E5E7E6] bg-[#FFFFFF] px-3 py-2 text-sm text-[#111827]"
            >
              {presentations.map((pres) => (
                <option key={pres.id} value={pres.id}>
                  {pres.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {songs.map((song) => {
              const checked = checkedSongIds.includes(song.id);
              return (
                <label
                  key={song.id}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 cursor-pointer transition-colors ${
                    checked
                      ? "border-[#1F6B4A] bg-[#EAF4EE]/60"
                      : "border-[#E5E7E6] bg-[#FFFFFF]"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSong(song.id)}
                    className="rounded accent-[#1F6B4A]"
                  />
                  <span className="text-xs font-semibold text-[#111827] truncate">
                    {song.title}
                  </span>
                </label>
              );
            })}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!targetPresentationId || checkedSongIds.length === 0 || saving}
              className="px-5 py-2 rounded-full bg-[#1F6B4A] text-white text-xs font-bold disabled:opacity-50"
            >
              {t.themeOrganizer.saveLinks}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
