"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Save } from "lucide-react";
import { useUserRole } from "@/application/hooks/use-user-role";
import { MAX_NOTE_LENGTH } from "@/domain/constants/choir.constants";
import type { Presentation, Song } from "@/domain/entities/choir";
import { normalizeSearchText } from "@/domain/services/song.service";
import { useI18n } from "@/i18n/use-i18n";
import {
  UnauthorizedSessionError,
  fetchPresentations,
  fetchSongs,
  saveSongApi,
} from "@/presentation/lib/api-client";
import { FeedbackBanner } from "@/presentation/components/molecules/FeedbackBanner";
import { ConductorGate } from "@/presentation/components/organisms/ConductorGate";
import { ScreenHeader } from "@/presentation/components/organisms/ScreenHeader";

function NewSongContent() {
  const { t } = useI18n();
  const router = useRouter();
  const [role, toggleRole] = useUserRole();

  const [existingSongs, setExistingSongs] = useState<Song[]>([]);
  const [presentations, setPresentations] = useState<Presentation[]>([]);
  const [title, setTitle] = useState("");
  const [presentationId, setPresentationId] = useState("");
  const [note, setNote] = useState("");
  const [published, setPublished] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([fetchSongs(), fetchPresentations()])
      .then(([sRes, pRes]) => {
        if (!active) return;
        setExistingSongs(sRes.songs);
        setPresentations(pRes.presentations);
        if (pRes.presentations.length > 0) {
          setPresentationId(pRes.presentations[0].id);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError(t.library.titleRequiredError);
      return;
    }

    const norm = normalizeSearchText(trimmed);
    const duplicate = existingSongs.some(
      (s) => normalizeSearchText(s.title) === norm
    );
    if (duplicate) {
      setError(t.library.duplicateTitleError);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const created = await saveSongApi({
        title: trimmed,
        presentationId,
        note: note.trim() || null,
        published,
        status: published ? "ativa" : "rascunho",
        files: [],
      });
      router.push(`/biblioteca/${created.id}`);
    } catch (err) {
      if (err instanceof UnauthorizedSessionError) {
        setError(t.authPin.sessionExpiredWarning);
      } else {
        setError(t.manage.feedbackError);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-12">
      <ScreenHeader active="library" role={role} onToggleRole={toggleRole} />

      <main className="mx-auto max-w-[1200px] px-4 sm:px-6 py-8 flex flex-col gap-5">
        <Link
          href="/biblioteca"
          className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#1F6B4A] hover:text-[#14502F] -mb-2 min-h-[44px] self-start"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t.library.backToLibrary}</span>
        </Link>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.01em] text-[#111827] leading-tight mb-1">
              {t.library.newSong}
            </h1>
            <p className="text-[14px] text-[#5F6672] m-0">{t.library.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/biblioteca"
              className="inline-flex items-center justify-center min-h-[44px] px-[18px] rounded-[10px] border border-[#D1D5DB] bg-white text-[#1F6B4A] text-[14px] font-semibold hover:bg-[#F6F7F6] transition-colors"
            >
              {t.common.cancel}
            </Link>
            <button
              type="submit"
              form="new-song-form"
              disabled={saving}
              data-testid="new-song-submit"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-[18px] rounded-[10px] border border-[#2F7D5B] bg-[#2F7D5B] text-white text-[14px] font-semibold hover:bg-[#256649] transition-colors disabled:opacity-60"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{t.common.save}</span>
            </button>
          </div>
        </div>

        {error && (
          <FeedbackBanner
            type="error"
            message={error}
            onDismiss={() => setError(null)}
          />
        )}

        <div className="flex flex-wrap gap-6 items-start">
          <section className="flex-[1_1_560px] min-w-0 bg-white border border-[#E5E7E6] rounded-[16px] p-6">
            <form
              id="new-song-form"
              onSubmit={handleSubmit}
              className="flex flex-col gap-[18px]"
            >
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-semibold text-[#111827]">
                  {t.manage.songTitle}
                </span>
                <input
                  id="song-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  data-testid="new-song-title"
                  className="min-h-[44px] w-full rounded-[10px] border border-[#D1D5DB] bg-white px-3.5 text-[14px] text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#2F7D5B]"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-semibold text-[#111827]">
                  {t.manage.songPresentation}
                </span>
                <select
                  id="song-presentation-select"
                  value={presentationId}
                  onChange={(e) => setPresentationId(e.target.value)}
                  className="min-h-[44px] w-full rounded-[10px] border border-[#D1D5DB] bg-white px-3.5 text-[14px] text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#2F7D5B]"
                >
                  <option value="">{t.home.noPresentation}</option>
                  {presentations.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-semibold text-[#111827]">
                  {t.manage.songNote}
                </span>
                <textarea
                  id="song-note-input"
                  rows={3}
                  maxLength={MAX_NOTE_LENGTH}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t.library.notePlaceholder}
                  className="w-full rounded-[10px] border border-[#D1D5DB] bg-white px-3.5 py-2.5 text-[14px] text-[#111827] resize-none focus:outline-none focus:ring-2 focus:ring-[#2F7D5B]"
                />
                <span className="text-[12px] text-[#5F6672]">
                  {t.library.charsRemaining.replace(
                    "{count}",
                    String(MAX_NOTE_LENGTH - note.length)
                  )}
                </span>
              </label>

              <label className="min-h-[44px] inline-flex items-center gap-2 text-[14px] font-medium text-[#111827] cursor-pointer self-start">
                <input
                  type="checkbox"
                  checked={published}
                  onChange={(e) => setPublished(e.target.checked)}
                  className="w-4 h-4 accent-[#2F7D5B]"
                />
                <span>{t.manage.published}</span>
              </label>
            </form>
          </section>

          <aside className="flex-[1_1_320px] min-w-0 flex flex-col gap-5">
            <section className="bg-white border border-[#E5E7E6] rounded-[16px] p-6">
              <h2 className="text-[16px] font-semibold text-[#111827] mb-2.5">
                {t.library.pdfSection} &amp; {t.library.voiceTracks}
              </h2>
              <p className="text-[14px] text-[#5F6672] leading-relaxed m-0">
                {t.library.emptyDescription}
              </p>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}

export default function NewSongPage() {
  return (
    <ConductorGate>
      <NewSongContent />
    </ConductorGate>
  );
}
