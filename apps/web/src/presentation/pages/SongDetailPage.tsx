
import Link from "@/presentation/components/atoms/AppLink";
import { useParams } from "react-router";
import { useRouter } from "@/presentation/hooks/use-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  FileText,
  Save,
  Trash2,
  Upload,
  Volume2,
} from "lucide-react";
import { useUserRole } from "@/presentation/hooks/use-user-role";
import {
  type AudioLabel,
  MAX_AUDIO_BYTES,
  MAX_NOTE_LENGTH,
  MAX_PDF_BYTES,
} from "@/domain/constants/choir.constants";
import type { ChoirVoice, Presentation, Song } from "@/domain/entities/choir";
import {
  formatFileSize,
  getPresentationsForSong,
  normalizeSearchText,
} from "@/domain/services/song.service";
import { isSupportedSongUploadFile } from "@/domain/services/storage-path.service";
import { useI18n } from "@/i18n/use-i18n";
import {
  UnauthorizedSessionError,
  deleteSongFileApi,
  fetchChoir,
  fetchPresentations,
  fetchSongs,
  saveSongApi,
  softDeleteSongApi,
  uploadSongFileApi,
} from "@/presentation/lib/api-client";
import { SongFileActions } from "@/presentation/components/molecules/SongFileActions";
import {
  AudioEncodingError,
  convertAudioToM4aInBrowser,
} from "@/presentation/lib/audio-m4a.client";
import { openConfirmDialog } from "@/presentation/components/molecules/ConfirmDialog";
import { FeedbackBanner } from "@/presentation/components/molecules/FeedbackBanner";
import {
  ListErrorState,
  ListSkeleton,
} from "@/presentation/components/molecules/ListStateView";
import { ConductorGate } from "@/presentation/components/organisms/ConductorGate";
import { AppHeader } from "@/presentation/components/organisms/AppHeader";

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
  const [note, setNote] = useState("");
  const [published, setPublished] = useState(true);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingLabel, setUploadingLabel] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<{ label: string; message: string } | null>(null);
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
    return getPresentationsForSong(song, presentations);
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
        presentationId: "",
        note: note.trim() || null,
        published,
        status: published ? "ativa" : "rascunho",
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

  function uploadFailureMessage(err: unknown): string {
    if (err instanceof UnauthorizedSessionError) {
      return t.authPin.sessionExpiredWarning;
    }
    if (err instanceof AudioEncodingError) {
      if (err.code === "too_long") {
        const minutes = err.maxDurationSec ? Math.floor(err.maxDurationSec / 60) : 0;
        return t.library.audioTooLongError.replace("{minutes}", String(minutes));
      }
      if (err.code === "unsupported") {
        return t.library.audioUnsupportedError;
      }
      return t.library.conversionError;
    }
    return t.library.uploadError;
  }

  async function handleDeleteFile(fileId: string) {
    if (!song) return;
    const confirmed = await openConfirmDialog({
      title: t.library.deleteFile,
      message: t.library.confirmDeleteFile,
      confirmLabel: t.library.deleteFile,
      cancelLabel: t.common.cancel,
      tone: "danger",
    });
    if (!confirmed) return;
    setFeedback(null);
    try {
      const updated = await deleteSongFileApi(song.id, fileId);
      setSong(updated);
      setFeedback({ type: "success", message: t.library.fileDeleted });
    } catch (err) {
      if (err instanceof UnauthorizedSessionError) {
        setFeedback({ type: "error", message: t.authPin.sessionExpiredWarning });
      } else {
        setFeedback({ type: "error", message: t.manage.feedbackError });
      }
    }
  }

  async function handlePdfUpload(file: File | undefined) {
    if (!file || !song) return;
    if (file.size > MAX_PDF_BYTES) {
      setFeedback({ type: "error", message: t.library.fileTooLargeError });
      return;
    }

    setUploadingLabel("PDF");
    setUploadError(null);
    setFeedback(null);
    try {
      const updated = await uploadSongFileApi({
        songId: song.id,
        content: file,
        fileName: file.name,
        type: "pdf",
        label: "PDF",
      });
      setSong(updated);
      setFeedback({ type: "success", message: t.manage.feedbackFileUploaded });
    } catch (err) {
      setUploadError({ label: "PDF", message: uploadFailureMessage(err) });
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

    setUploadingLabel(label);
    setUploadError(null);
    setFeedback(null);
    try {
      const converted = await convertAudioToM4aInBrowser(file, label);
      const updated = await uploadSongFileApi({
        durationSec: converted.durationSec,
        songId: song.id,
        content: new Blob([converted.blob], { type: converted.mimeType }),
        fileName: converted.fileName,
        type: "audio",
        label,
        voiceId,
      });
      setSong(updated);
      setFeedback({
        type: "success",
        message: converted.converted
          ? t.library.conversionDone
          : t.manage.feedbackFileUploaded,
      });
    } catch (err) {
      setUploadError({ label, message: uploadFailureMessage(err) });
    } finally {
      setUploadingLabel(null);
    }
  }

  async function handleOtherUpload(file: File | undefined) {
    if (!file || !song) return;
    if (!isSupportedSongUploadFile(file)) {
      setUploadError({ label: "Other", message: t.library.invalidFileTypeError });
      return;
    }
    const isPdf =
      file.name.trim().toLowerCase().endsWith(".pdf") ||
      file.type === "application/pdf";
    if (isPdf && file.size > MAX_PDF_BYTES) {
      setUploadError({ label: "Other", message: t.library.fileTooLargeError });
      return;
    }

    setUploadingLabel("Other");
    setUploadError(null);
    setFeedback(null);
    try {
      if (isPdf) {
        const updated = await uploadSongFileApi({
          songId: song.id,
          content: file,
          fileName: file.name,
          type: "pdf",
          label: "Other",
          replace: "same-name",
        });
        setSong(updated);
        setFeedback({ type: "success", message: t.manage.feedbackFileUploaded });
      } else {
        const converted = await convertAudioToM4aInBrowser(file, "Other");
        const updated = await uploadSongFileApi({
          durationSec: converted.durationSec,
          songId: song.id,
          content: new Blob([converted.blob], { type: converted.mimeType }),
          fileName: converted.fileName,
          type: "audio",
          label: "Other",
          replace: "same-name",
        });
        setSong(updated);
        setFeedback({
          type: "success",
          message: converted.converted
            ? t.library.conversionDone
            : t.manage.feedbackFileUploaded,
        });
      }
    } catch (err) {
      setUploadError({ label: "Other", message: uploadFailureMessage(err) });
    } finally {
      setUploadingLabel(null);
    }
  }

  async function handleMoveToTrash() {
    if (!song) return;
    const confirmed = await openConfirmDialog({
      title: t.library.moveToTrash,
      message: t.library.confirmTrash,
      confirmLabel: t.library.moveToTrash,
      cancelLabel: t.common.cancel,
      tone: "danger",
    });
    if (!confirmed) return;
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

  const songFiles = song?.files ?? [];
  const activePdfs = songFiles.filter(
    (f) => f.active && f.type === "pdf" && f.label !== "Other"
  );
  const activeOthers = songFiles.filter((f) => f.active && f.label === "Other");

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
      <AppHeader active="library" role={role} onToggleRole={toggleRole} />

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
                      : activePdfs.length > 0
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
              {uploadError?.label === "PDF" && (
                <p role="alert" data-testid="song-upload-error" className="text-xs font-semibold text-[#B71C1C]">
                  {uploadError.message}
                </p>
              )}
              {activePdfs.length > 0 ? (
                <ul className="space-y-2">
                  {activePdfs.map((pdf) => (
                    <li key={pdf.id} data-testid="song-pdf-row" className="space-y-1.5">
                      <p className="text-xs text-[#4B5563]">
                        {pdf.fileName} · {formatFileSize(pdf.sizeBytes)}
                        {pdf.version ? ` · v${pdf.version}` : ""}
                      </p>
                      <SongFileActions file={pdf} onDelete={() => void handleDeleteFile(pdf.id)} />
                    </li>
                  ))}
                </ul>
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
                        {file && <SongFileActions file={file} onDelete={() => void handleDeleteFile(file.id)} />}
                        {uploadError?.label === row.label && (
                          <p role="alert" data-testid="song-upload-error" className="mt-1.5 text-xs font-semibold text-[#B71C1C]">
                            {uploadError.message}
                          </p>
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
                        {file && <SongFileActions file={file} onDelete={() => void handleDeleteFile(file.id)} />}
                        {uploadError?.label === row.label && (
                          <p role="alert" data-testid="song-upload-error" className="mt-1.5 text-xs font-semibold text-[#B71C1C]">
                            {uploadError.message}
                          </p>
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

            <section className="coral-card p-5 space-y-3" data-testid="song-other-section">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-bold text-[#111827]">
                  {t.library.otherSectionTitle}
                </h2>
                <label className="coral-pill-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#1F6B4A]" aria-hidden="true" />
                  <span>
                    {uploadingLabel === "Other"
                      ? t.library.convertingOpus
                      : t.library.uploadOtherAction}
                  </span>
                  <input
                    type="file"
                    data-testid="song-other-input"
                    accept=".pdf,.mp3,.m4a,.wav,.flac,.ogg,application/pdf,audio/*"
                    className="hidden"
                    onChange={(e) => void handleOtherUpload(e.target.files?.[0])}
                  />
                </label>
              </div>
              {uploadError?.label === "Other" && (
                <p role="alert" data-testid="song-upload-error" className="text-xs font-semibold text-[#B71C1C]">
                  {uploadError.message}
                </p>
              )}
              {activeOthers.length > 0 ? (
                <ul className="space-y-2">
                  {activeOthers.map((other) => (
                    <li key={other.id} data-testid="song-other-row" className="space-y-1.5">
                      <p className="text-xs text-[#4B5563]">
                        {other.fileName} · {other.type.toUpperCase()} · {formatFileSize(other.sizeBytes)}
                        {other.version ? ` · v${other.version}` : ""}
                      </p>
                      <SongFileActions file={other} onDelete={() => void handleDeleteFile(other.id)} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#4B5563]">{t.manage.notUploaded}</p>
              )}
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
