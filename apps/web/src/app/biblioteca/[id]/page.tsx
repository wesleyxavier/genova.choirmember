"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  FileText,
  Save,
  Trash2,
  Upload,
  Volume2,
} from "lucide-react";
import { useUserRole } from "@/application/hooks/use-user-role";
import {
  type AudioLabel,
  MAX_AUDIO_BYTES,
  MAX_NOTE_LENGTH,
  MAX_PDF_BYTES,
} from "@/domain/constants/choir.constants";
import type { ChoirVoice, Presentation, Song } from "@/domain/entities/choir";
import type { SongFile } from "@/domain/entities/song-file";
import { formatFileSize, normalizeSearchText } from "@/domain/services/song.service";
import { useI18n } from "@/i18n/use-i18n";
import {
  UnauthorizedSessionError,
  fetchChoir,
  fetchPresentations,
  fetchSongs,
  saveSongApi,
  softDeleteSongApi,
} from "@/presentation/lib/api-client";
import { convertAudioToOpusInBrowser } from "@/presentation/lib/audio-opus.client";
import { FeedbackBanner } from "@/presentation/components/molecules/FeedbackBanner";
import {
  ListErrorState,
  ListSkeleton,
} from "@/presentation/components/molecules/ListStateView";
import { ConductorGate } from "@/presentation/components/organisms/ConductorGate";
import { ScreenHeader } from "@/presentation/components/organisms/ScreenHeader";

function SongDetailContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const [role, toggleRole] = useUserRole();

  const [song, setSong] = useState<Song | null>(null);
  const [allSongs, setAllSongs] = useState<Song[]>([]);
  const [presentations, setPresentations] = useState<Presentation[]>([]);
  const [voices, setVoices] = useState<ChoirVoice[]>([]);

  const [title, setTitle] = useState("");
  const [presentationId, setPresentationId] = useState("");
  const [note, setNote] = useState("");
  const [published, setPublished] = useState(true);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingLabel, setUploadingLabel] = useState<string | null>(null);
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [songsRes, presRes, choirRes] = await Promise.all([
        fetchSongs(),
        fetchPresentations(),
        fetchChoir(),
      ]);
      const found = songsRes.songs.find((s) => s.id === id) ?? null;
      setAllSongs(songsRes.songs);
      setPresentations(presRes.presentations);
      setVoices(
        (choirRes.choir.voices ?? [])
          .filter((v) => v.active)
          .sort((a, b) => a.order - b.order)
      );
      if (found) {
        setSong(found);
        setTitle(found.title);
        setPresentationId(found.presentationId);
        setNote(found.note ?? "");
        setPublished(found.published);
      } else {
        setSong(null);
      }
    } catch {
      setError(t.states.errorDescription);
    } finally {
      setLoading(false);
    }
  }, [id, t.states.errorDescription]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const linkedPresentations = useMemo(() => {
    if (!song) return [];
    return presentations.filter(
      (p) =>
        p.id === song.presentationId ||
        (p.songs ?? []).some((ref) => ref.songId === song.id)
    );
  }, [presentations, song]);

  async function handleSaveMeta(e: React.FormEvent) {
    e.preventDefault();
    if (!song) return;
    const trimmed = title.trim();
    if (!trimmed) {
      setFeedback({ type: "error", message: t.library.titleRequiredError });
      return;
    }
    const norm = normalizeSearchText(trimmed);
    if (
      allSongs.some((s) => s.id !== song.id && normalizeSearchText(s.title) === norm)
    ) {
      setFeedback({ type: "error", message: t.library.duplicateTitleError });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const updated = await saveSongApi({
        id: song.id,
        title: trimmed,
        presentationId,
        note: note.trim() || null,
        published,
        status: published ? "ativa" : "rascunho",
        files: song.files,
      });
      setSong(updated);
      setFeedback({ type: "success", message: t.manage.feedbackSongSaved });
    } catch (err) {
      if (err instanceof UnauthorizedSessionError) {
        setFeedback({ type: "error", message: t.authPin.sessionExpiredWarning });
      } else {
        setFeedback({ type: "error", message: t.manage.feedbackError });
      }
    } finally {
      setSaving(false);
    }
  }

  async function uploadBlobToStorage(
    path: string,
    blob: Blob,
    fileName: string
  ): Promise<string> {
    const formData = new FormData();
    formData.append("path", path);
    formData.append("file", blob, fileName);

    const res = await fetch("/api/storage/google-drive/upload", {
      method: "POST",
      body: formData,
    });
    if (res.ok) {
      const data = (await res.json()) as { storageKey?: string };
      return data.storageKey || path;
    }
    return path;
  }

  async function handlePdfUpload(file: File | undefined) {
    if (!file || !song) return;
    if (file.size > MAX_PDF_BYTES) {
      setFeedback({ type: "error", message: t.library.fileTooLargeError });
      return;
    }

    setUploadingLabel("PDF");
    setFeedback(null);
    try {
      const storageKey = await uploadBlobToStorage(
        `songs/${song.id}/${file.name}`,
        file,
        file.name
      );
      const prevPdf = song.files.find((f) => f.type === "pdf" && f.active);
      const nextVersion = (prevPdf?.version ?? 0) + 1;
      const otherFiles = song.files.map((f) =>
        f.type === "pdf" ? { ...f, active: false } : f
      );
      const newFile: SongFile = {
        id: `file-${Date.now()}`,
        songId: song.id,
        type: "pdf",
        label: "PDF",
        fileName: file.name,
        storageKey,
        mimeType: "application/pdf",
        sizeBytes: file.size,
        active: true,
        uploadedAt: new Date().toISOString(),
        version: nextVersion,
      };
      const updated = await saveSongApi({
        id: song.id,
        title: song.title,
        presentationId: song.presentationId,
        note: song.note,
        published: song.published,
        files: [...otherFiles, newFile],
      });
      setSong(updated);
      setFeedback({ type: "success", message: t.manage.feedbackFileUploaded });
    } catch (err) {
      if (err instanceof UnauthorizedSessionError) {
        setFeedback({ type: "error", message: t.authPin.sessionExpiredWarning });
      } else {
        setFeedback({ type: "error", message: t.manage.feedbackError });
      }
    } finally {
      setUploadingLabel(null);
    }
  }

  async function handleAudioUpload(
    file: File | undefined,
    label: AudioLabel,
    voiceId?: string
  ) {
    if (!file || !song) return;
    if (file.size > MAX_AUDIO_BYTES) {
      setFeedback({ type: "error", message: t.library.fileTooLargeError });
      return;
    }

    setUploadingLabel(label);
    setFeedback(null);
    try {
      const converted = await convertAudioToOpusInBrowser(file, label);
      const url = URL.createObjectURL(converted.blob);
      setPreviewUrls((prev) => ({ ...prev, [label]: url }));

      const storageKey = await uploadBlobToStorage(
        `songs/${song.id}/${converted.fileName}`,
        converted.blob,
        converted.fileName
      );

      const prevTrack = song.files.find(
        (f) => f.type === "audio" && f.label === label && f.active
      );
      const nextVersion = (prevTrack?.version ?? 0) + 1;
      const otherFiles = song.files.map((f) =>
        f.type === "audio" && f.label === label ? { ...f, active: false } : f
      );

      const newFile: SongFile = {
        id: `file-${Date.now()}`,
        songId: song.id,
        type: "audio",
        label,
        voiceId,
        fileName: converted.fileName,
        storageKey,
        mimeType: converted.mimeType,
        sizeBytes: converted.blob.size,
        active: true,
        uploadedAt: new Date().toISOString(),
        version: nextVersion,
        conversion: {
          status: converted.converted ? "done" : "pending",
          updatedAt: new Date().toISOString(),
        },
      };

      const updated = await saveSongApi({
        id: song.id,
        title: song.title,
        presentationId: song.presentationId,
        note: song.note,
        published: song.published,
        files: [...otherFiles, newFile],
      });
      setSong(updated);
      setFeedback({
        type: "success",
        message: converted.converted
          ? t.library.conversionDone
          : t.manage.feedbackFileUploaded,
      });
    } catch (err) {
      if (err instanceof UnauthorizedSessionError) {
        setFeedback({ type: "error", message: t.authPin.sessionExpiredWarning });
      } else {
        setFeedback({ type: "error", message: t.manage.feedbackError });
      }
    } finally {
      setUploadingLabel(null);
    }
  }

  async function handleMoveToTrash() {
    if (!song) return;
    if (!window.confirm(t.library.confirmTrash)) return;
    try {
      await softDeleteSongApi(song.id);
      router.push("/biblioteca");
    } catch (err) {
      if (err instanceof UnauthorizedSessionError) {
        setFeedback({ type: "error", message: t.authPin.sessionExpiredWarning });
      } else {
        setFeedback({ type: "error", message: t.manage.feedbackError });
      }
    }
  }

  const activePdf = song?.files.find((f) => f.active && f.type === "pdf");

  const voiceRows: { label: AudioLabel; display: string; voiceId?: string }[] =
    [
      ...voices.map((v) => ({
        label: (v.name === "Contralto"
          ? "Alto"
          : v.name === "Baixo"
            ? "Bass"
            : v.name) as AudioLabel,
        display: `${v.name} (${v.abbr})`,
        voiceId: v.id,
      })),
    ];

  const fixedRows: { label: AudioLabel; display: string }[] = [
    { label: "Full", display: t.audioLabels.Full },
    { label: "Instrumental", display: t.audioLabels.Instrumental },
  ];

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-12">
      <ScreenHeader active="library" role={role} onToggleRole={toggleRole} />

      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/biblioteca"
            className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-bold text-[#1F6B4A] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{t.library.backToLibrary}</span>
          </Link>

          {song && (
            <button
              type="button"
              onClick={() => void handleMoveToTrash()}
              data-testid="song-move-to-trash"
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full bg-[#FDECEA] px-4 py-2 text-xs font-bold text-[#B71C1C] hover:bg-[#FAD2CF]"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>{t.library.moveToTrash}</span>
            </button>
          )}
        </div>

        {feedback && (
          <FeedbackBanner
            type={feedback.type}
            message={feedback.message}
            onDismiss={() => setFeedback(null)}
          />
        )}

        {loading && <ListSkeleton count={3} />}

        {!loading && error && (
          <ListErrorState message={error} onRetry={() => void loadData()} />
        )}

        {!loading && !error && !song && (
          <div className="coral-card p-8 text-center space-y-3">
            <h1 className="text-lg font-bold text-[#111827]">
              {t.states.notFoundTitle}
            </h1>
            <p className="text-sm text-[#4B5563]">{t.states.notFoundDescription}</p>
            <Link href="/biblioteca" className="coral-btn-primary inline-flex items-center px-5 py-2 text-sm">
              {t.library.backToLibrary}
            </Link>
          </div>
        )}

        {!loading && !error && song && (
          <>
            <form onSubmit={handleSaveMeta} className="coral-card p-5 space-y-4">
              <h1 className="text-xl font-bold text-[#111827]">{song.title}</h1>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label
                    htmlFor="edit-song-title"
                    className="text-xs font-bold text-[#4B5563]"
                  >
                    {t.manage.songTitle}
                  </label>
                  <input
                    id="edit-song-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E5E7E6] bg-white px-3.5 py-2 text-sm text-[#111827]"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="edit-song-pres"
                    className="text-xs font-bold text-[#4B5563]"
                  >
                    {t.manage.songPresentation}
                  </label>
                  <select
                    id="edit-song-pres"
                    value={presentationId}
                    onChange={(e) => setPresentationId(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E5E7E6] bg-white px-3.5 py-2 text-sm text-[#111827]"
                  >
                    <option value="">{t.home.noPresentation}</option>
                    {presentations.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="edit-song-note"
                    className="text-xs font-bold text-[#4B5563]"
                  >
                    {t.manage.songNote}
                  </label>
                  <span className="text-xs text-[#4B5563]">
                    {t.library.charsRemaining.replace(
                      "{count}",
                      String(MAX_NOTE_LENGTH - note.length)
                    )}
                  </span>
                </div>
                <textarea
                  id="edit-song-note"
                  rows={2}
                  maxLength={MAX_NOTE_LENGTH}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t.library.notePlaceholder}
                  className="w-full rounded-xl border border-[#E5E7E6] bg-white px-3.5 py-2 text-sm text-[#111827]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-[#111827] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={published}
                    onChange={(e) => setPublished(e.target.checked)}
                    className="w-4 h-4 accent-[#1F6B4A]"
                  />
                  <span>{t.manage.published}</span>
                </label>

                <button
                  type="submit"
                  disabled={saving}
                  className="coral-btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-sm"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  <span>{t.common.save}</span>
                </button>
              </div>
            </form>

            <section className="coral-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#1F6B4A]" aria-hidden="true" />
                  <h2 className="text-base font-bold text-[#111827]">
                    {t.library.pdfSection}
                  </h2>
                </div>
                <label className="coral-pill-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#1F6B4A]" aria-hidden="true" />
                  <span>
                    {uploadingLabel === "PDF"
                      ? t.common.loading
                      : activePdf
                        ? t.manage.replaceFile
                        : t.manage.uploadPdf}
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={(e) => void handlePdfUpload(e.target.files?.[0])}
                  />
                </label>
              </div>
              {activePdf ? (
                <p className="text-xs text-[#4B5563]">
                  {activePdf.fileName} · {formatFileSize(activePdf.sizeBytes)}
                  {activePdf.version ? ` · v${activePdf.version}` : ""}
                </p>
              ) : (
                <p className="text-xs text-[#4B5563]">{t.manage.noPdfUploaded}</p>
              )}
            </section>

            <section className="coral-card p-5 space-y-4">
              <h2 className="text-base font-bold text-[#111827]">
                {t.library.voiceTracks}
              </h2>
              <ul className="divide-y divide-[#E5E7E6]">
                {voiceRows.map((row) => {
                  const file = song.files.find(
                    (f) =>
                      f.active &&
                      f.type === "audio" &&
                      (f.label === row.label || f.voiceId === row.voiceId)
                  );
                  const preview = previewUrls[row.label];
                  return (
                    <li
                      key={row.display}
                      className="py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#111827] flex items-center gap-2">
                          <Volume2 className="w-4 h-4 text-[#1F6B4A]" aria-hidden="true" />
                          <span>{row.display}</span>
                        </p>
                        <p className="text-xs text-[#4B5563]">
                          {file
                            ? `${file.fileName} · ${formatFileSize(file.sizeBytes)}${file.version ? ` · v${file.version}` : ""}`
                            : t.manage.notUploaded}
                        </p>
                        {preview && (
                          <audio controls src={preview} className="mt-2 h-8 max-w-xs" />
                        )}
                      </div>

                      <label className="coral-pill-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-[#1F6B4A]" aria-hidden="true" />
                        <span>
                          {uploadingLabel === row.label
                            ? t.library.convertingOpus
                            : file
                              ? t.manage.replaceFile
                              : t.manage.uploadAudio}
                        </span>
                        <input
                          type="file"
                          accept="audio/*"
                          className="hidden"
                          onChange={(e) =>
                            void handleAudioUpload(
                              e.target.files?.[0],
                              row.label,
                              row.voiceId
                            )
                          }
                        />
                      </label>
                    </li>
                  );
                })}
              </ul>

              <h3 className="text-sm font-bold text-[#111827] pt-2 border-t border-[#E5E7E6]">
                {t.library.fixedTracks}
              </h3>
              <ul className="divide-y divide-[#E5E7E6]">
                {fixedRows.map((row) => {
                  const file = song.files.find(
                    (f) => f.active && f.type === "audio" && f.label === row.label
                  );
                  const preview = previewUrls[row.label];
                  return (
                    <li
                      key={row.label}
                      className="py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#111827]">
                          {row.display}
                        </p>
                        <p className="text-xs text-[#4B5563]">
                          {file
                            ? `${file.fileName} · ${formatFileSize(file.sizeBytes)}${file.version ? ` · v${file.version}` : ""}`
                            : t.manage.notUploaded}
                        </p>
                        {preview && (
                          <audio controls src={preview} className="mt-2 h-8 max-w-xs" />
                        )}
                      </div>

                      <label className="coral-pill-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-[#1F6B4A]" aria-hidden="true" />
                        <span>
                          {uploadingLabel === row.label
                            ? t.library.convertingOpus
                            : file
                              ? t.manage.replaceFile
                              : t.manage.uploadAudio}
                        </span>
                        <input
                          type="file"
                          accept="audio/*"
                          className="hidden"
                          onChange={(e) =>
                            void handleAudioUpload(e.target.files?.[0], row.label)
                          }
                        />
                      </label>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section className="coral-card p-5 space-y-2">
              <h2 className="text-sm font-bold text-[#111827]">
                {t.library.linkedPresentations}
              </h2>
              {linkedPresentations.length === 0 ? (
                <p className="text-xs text-[#4B5563]">{t.home.noPresentation}</p>
              ) : (
                <ul className="space-y-1.5">
                  {linkedPresentations.map((p) => (
                    <li key={p.id}>
                      <Link
                        href={`/apresentacoes/${p.id}`}
                        className="text-sm font-semibold text-[#1F6B4A] hover:underline"
                      >
                        {p.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default function SongDetailPage() {
  return (
    <ConductorGate>
      <SongDetailContent />
    </ConductorGate>
  );
}
