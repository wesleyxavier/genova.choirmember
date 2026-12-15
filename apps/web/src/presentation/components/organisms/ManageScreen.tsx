"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useStorageProviders } from "@/application/hooks/use-storage-providers";
import { useUserRole } from "@/application/hooks/use-user-role";
import type { HomeDataDto } from "@/application/use-cases/home/load-home.usecase";
import {
  deleteSongPermanentlyUseCase,
  loadHomeUseCase,
  savePresentationUseCase,
  saveSongUseCase,
} from "@/di/container";
import { useI18n } from "@/i18n/use-i18n";
import { DEFAULT_CHOIR_SLUG } from "@/infrastructure/config/env";
import { Button } from "../atoms/Button";
import { Card } from "../atoms/Card";
import { Input } from "../atoms/Input";
import { EmptyState } from "../molecules/EmptyState";
import { FeedbackBanner } from "../molecules/FeedbackBanner";
import { StorageProviderSelector } from "../molecules/StorageProviderSelector";

export function ManageScreen() {
  const { t } = useI18n();
  const [role] = useUserRole();
  const storage = useStorageProviders();
  const [data, setData] = useState<HomeDataDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(
    null
  );

  const [presName, setPresName] = useState("");
  const [songTitle, setSongTitle] = useState("");
  const [songNote, setSongNote] = useState("");
  const [songPresId, setSongPresId] = useState("");

  const reload = useCallback(async () => {
    const res = await loadHomeUseCase.execute(DEFAULT_CHOIR_SLUG);
    setData(res);
    if (!songPresId && res.presentations[0]) {
      setSongPresId(res.presentations[0].id);
    }
  }, [songPresId]);

  useEffect(() => {
    reload().finally(() => setLoading(false));
  }, [reload]);

  if (loading) {
    return <p className="py-10 text-center text-sm text-slate-500">{t.common.loading}</p>;
  }

  if (role !== "conductor") {
    return (
      <EmptyState
        title={t.manage.conductorOnly}
        description={t.manage.conductorOnlyDescription}
      />
    );
  }

  async function handleCreatePresentation(e: React.FormEvent) {
    e.preventDefault();
    if (!data || !storage.canCreatePresentation) return;
    try {
      await savePresentationUseCase.execute({
        choirId: data.choir.id,
        name: presName,
        status: "current",
        order: data.presentations.length + 1,
      });
      setPresName("");
      setFeedback({ type: "success", message: t.manage.feedbackPresentationSaved });
      await reload();
    } catch {
      setFeedback({ type: "error", message: t.manage.feedbackError });
    }
  }

  async function handleCreateSong(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    try {
      await saveSongUseCase.execute({
        choirId: data.choir.id,
        presentationId: songPresId || data.presentations[0]?.id || "",
        title: songTitle,
        note: songNote || null,
        published: true,
      });
      setSongTitle("");
      setSongNote("");
      setFeedback({ type: "success", message: t.manage.feedbackSongSaved });
      await reload();
    } catch {
      setFeedback({ type: "error", message: t.manage.feedbackError });
    }
  }

  async function handleDeleteSong(songId: string) {
    try {
      await deleteSongPermanentlyUseCase.execute(songId);
      setFeedback({ type: "success", message: t.manage.feedbackSongDeleted });
      await reload();
    } catch {
      setFeedback({ type: "error", message: t.manage.feedbackError });
    }
  }

  return (
    <div className="flex flex-col gap-6 pb-20 md:pb-8">
      <h1 className="text-2xl font-extrabold text-slate-900">{t.manage.title}</h1>

      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-base font-bold text-slate-900">{t.manage.newPresentation}</h2>
          <form onSubmit={handleCreatePresentation} className="flex flex-col gap-3">
            <Input
              label={t.manage.presentationName}
              value={presName}
              onChange={(e) => setPresName(e.target.value)}
              required
            />
            <StorageProviderSelector
              providers={storage.providers}
              selectedProviderId={storage.selectedProviderId}
              showSelector={storage.showSelector}
              onSelect={storage.setSelectedProviderId}
            />
            <Button type="submit" disabled={!storage.canCreatePresentation}>
              {t.common.save}
            </Button>
          </form>
        </Card>

        <Card>
          <h2 className="mb-3 text-base font-bold text-slate-900">{t.manage.newSong}</h2>
          <form onSubmit={handleCreateSong} className="flex flex-col gap-3">
            <Input
              label={t.manage.songTitle}
              value={songTitle}
              onChange={(e) => setSongTitle(e.target.value)}
              required
            />
            <Input
              label={t.manage.songNote}
              value={songNote}
              onChange={(e) => setSongNote(e.target.value)}
            />
            <select
              value={songPresId}
              onChange={(e) => setSongPresId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              aria-label={t.manage.songPresentation}
            >
              {(data?.presentations ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <Button type="submit">{t.common.save}</Button>
          </form>
        </Card>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-bold text-slate-900">{t.repertoire.title}</h2>
        <div className="flex flex-col gap-2">
          {(data?.allSongs ?? []).map((song) => (
            <Card key={song.id} className="flex items-center justify-between gap-3">
              <div>
                <p className="font-bold text-slate-900">{song.title}</p>
                {song.note && <p className="text-xs text-slate-500">{song.note}</p>}
              </div>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => handleDeleteSong(song.id)}
              >
                {t.common.delete}
              </Button>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
