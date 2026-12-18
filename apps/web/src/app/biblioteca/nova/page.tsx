"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, FileText, Music, UploadCloud, X } from "lucide-react";
import { useUserRole } from "@/client/application/hooks/use-user-role";
import {
  type AudioLabel,
  type FileType,
  MAX_AUDIO_BYTES,
  MAX_NOTE_LENGTH,
  MAX_PDF_BYTES,
} from "@/shared/domain/constants/choir.constants";
import type { ChoirVoice, Song } from "@/shared/domain/entities/choir";
import {
  formatFileSize,
  normalizeSearchText,
} from "@/shared/domain/services/song.service";
import {
  classifySongUploadFile,
  isSupportedSongUploadFile,
} from "@/shared/domain/services/storage-path.service";
import { useI18n } from "@/client/i18n/use-i18n";
import {
  UnauthorizedSessionError,
  fetchChoir,
  fetchSongs,
  saveSongApi,
  uploadSongFileApi,
} from "@/client/presentation/lib/api-client";
import { convertAudioToOpusInBrowser } from "@/client/presentation/lib/audio-opus.client";
import { FeedbackBanner } from "@/client/presentation/components/molecules/FeedbackBanner";
import { ConductorGate } from "@/client/presentation/components/organisms/ConductorGate";
import { AppHeader } from "@/client/presentation/components/organisms/AppHeader";

interface StagedSongFile {
  localId: string;
  file: File;
  type: FileType | null;
  label: "PDF" | AudioLabel | null;
  voiceId?: string;
  recognized: boolean;
}

function resolveFileSelectionValue(item: StagedSongFile, voices: ChoirVoice[]): string {
  if (!item.label) return "";
  if (item.label === "PDF") return "PDF";
  if (item.voiceId && voices.some((v) => v.id === item.voiceId)) {
    return `voice:${item.voiceId}:${item.label}`;
  }
  const matchingVoice = voices.find((v) => voiceAudioLabel(v) === item.label);
  if (matchingVoice) {
    return `voice:${matchingVoice.id}:${item.label}`;
  }
  return `label:${item.label}`;
}

function voiceAudioLabel(voice: ChoirVoice): AudioLabel {
  const norm = normalizeSearchText(voice.name);
  if (norm.includes("soprano")) return "Soprano";
  if (norm.includes("contralto") || norm.includes("alto")) return "Alto";
  if (norm.includes("tenor")) return "Tenor";
  if (norm.includes("baixo") || norm.includes("baritono") || norm.includes("bass")) {
    return "Bass";
  }
  return "Soprano";
}

function NewSongContent() {
  const { t } = useI18n();
  const router = useRouter();
  const [role, toggleRole] = useUserRole();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [existingSongs, setExistingSongs] = useState<Song[]>([]);
  const [voices, setVoices] = useState<ChoirVoice[]>([]);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [stagedFiles, setStagedFiles] = useState<StagedSongFile[]>([]);
  const [createdSongId, setCreatedSongId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingStatus, setSavingStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([fetchSongs(), fetchChoir()])
      .then(([sRes, cRes]) => {
        if (!active) return;
        setExistingSongs(sRes.songs);
        setVoices(
          (cRes.choir.voices ?? [])
            .filter((v) => v.active)
            .sort((a, b) => a.order - b.order)
        );
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  function addFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    const next: StagedSongFile[] = [];

    for (const file of Array.from(fileList)) {
      if (!isSupportedSongUploadFile(file)) {
        setError(t.library.invalidFileTypeError);
        return;
      }
      const isPdf =
        file.name.trim().toLowerCase().endsWith(".pdf") ||
        file.type === "application/pdf";
      const maxBytes = isPdf ? MAX_PDF_BYTES : MAX_AUDIO_BYTES;
      if (file.size > maxBytes) {
        setError(t.library.fileTooLargeError);
        return;
      }

      const detected = classifySongUploadFile(file.name, voices);
      next.push({
        localId: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        type: detected.type,
        label: detected.label,
        voiceId: detected.voiceId,
        recognized: detected.recognized,
      });
    }

    if (next.length > 0) {
      setStagedFiles((prev) => [...prev, ...next]);
    }
  }

  function handleTypeChange(localId: string, rawValue: string) {
    setStagedFiles((prev) =>
      prev.map((item) => {
        if (item.localId !== localId) return item;
        if (!rawValue) {
          return { ...item, label: null, voiceId: undefined, recognized: false };
        }
        if (rawValue === "PDF") {
          return { ...item, type: "pdf", label: "PDF", voiceId: undefined, recognized: true };
        }
        if (rawValue.startsWith("voice:")) {
          const [, voiceId, audioLabel] = rawValue.split(":");
          return {
            ...item,
            type: "audio",
            label: audioLabel as AudioLabel,
            voiceId,
            recognized: true,
          };
        }
        const label = rawValue.replace("label:", "") as AudioLabel;
        return {
          ...item,
          type: item.type ?? "audio",
          label,
          voiceId: undefined,
          recognized: true,
        };
      })
    );
  }

  function removeFile(localId: string) {
    setStagedFiles((prev) => prev.filter((item) => item.localId !== localId));
  }

  async function saveWithMode(saveAsDraft: boolean) {
    const trimmed = title.trim();
    if (!trimmed) {
      setError(t.library.titleRequiredError);
      return;
    }

    const norm = normalizeSearchText(trimmed);
    const duplicate = existingSongs.some(
      (s) => s.id !== createdSongId && normalizeSearchText(s.title) === norm
    );
    if (duplicate) {
      setError(t.library.duplicateTitleError);
      return;
    }

    if (stagedFiles.some((f) => !f.label || !f.type)) {
      setError(t.library.unrecognizedFileError);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const hasFiles = stagedFiles.length > 0;
      const shouldPublish = !saveAsDraft && hasFiles;

      const song = await saveSongApi({
        id: createdSongId ?? undefined,
        title: trimmed,
        presentationId: "",
        note: note.trim() || null,
        published: shouldPublish,
        status: shouldPublish ? "ativa" : "rascunho",
      });
      setCreatedSongId(song.id);

      for (const item of stagedFiles) {
        const replaceMode = item.label === "Other" ? "same-name" : undefined;
        if (item.type === "pdf") {
          await uploadSongFileApi({
            songId: song.id,
            content: item.file,
            fileName: item.file.name,
            type: "pdf",
            label: item.label === "Other" ? "Other" : "PDF",
            replace: replaceMode,
          });
        } else if (item.label && item.label !== "PDF") {
          setSavingStatus(t.library.convertingOpus);
          const converted = await convertAudioToOpusInBrowser(item.file, item.label);
          setSavingStatus(null);
          await uploadSongFileApi({
            durationSec: converted.durationSec,
            songId: song.id,
            content: new Blob([converted.blob], { type: converted.mimeType }),
            fileName: converted.fileName,
            type: "audio",
            label: item.label,
            voiceId: item.voiceId,
            replace: replaceMode,
          });
        }
      }

      router.push(`/biblioteca/${song.id}`);
    } catch (err) {
      if (err instanceof UnauthorizedSessionError) {
        setError(t.authPin.sessionExpiredWarning);
      } else {
        setError(t.library.uploadError);
      }
    } finally {
      setSavingStatus(null);
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-12">
      <AppHeader active="library" role={role} onToggleRole={toggleRole} />

      <main className="mx-auto max-w-[1200px] px-4 sm:px-6 py-8 flex flex-col gap-5">
        <Link
          href="/biblioteca"
          className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#1F6B4A] hover:text-[#14502F] -mb-2 min-h-[44px] self-start"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t.library.title}</span>
        </Link>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.01em] text-[#111827] leading-tight mb-1">
              {t.library.addSongTitle}
            </h1>
            <p className="text-[14px] text-[#5F6672] m-0">{t.library.addSongSubtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/biblioteca"
              className="inline-flex items-center justify-center min-h-[44px] px-[18px] rounded-[10px] border border-[#D1D5DB] bg-white text-[#1F6B4A] text-[14px] font-semibold hover:bg-[#F6F7F6] transition-colors"
            >
              {t.common.cancel}
            </Link>
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveWithMode(true)}
              data-testid="new-song-draft-submit"
              className="inline-flex items-center justify-center min-h-[44px] px-[18px] rounded-[10px] border border-[#D1D5DB] bg-white text-[#1F6B4A] text-[14px] font-semibold hover:bg-[#F6F7F6] transition-colors disabled:opacity-60"
            >
              {t.library.saveDraftAction}
            </button>
            <button
              type="submit"
              form="new-song-form"
              disabled={saving}
              data-testid="new-song-submit"
              className="inline-flex items-center justify-center min-h-[44px] px-[18px] rounded-[10px] border border-[#2F7D5B] bg-[#2F7D5B] text-white text-[14px] font-semibold hover:bg-[#256649] transition-colors disabled:opacity-60"
            >
              {savingStatus ?? t.library.saveSongAction}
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
              onSubmit={(e) => {
                e.preventDefault();
                void saveWithMode(false);
              }}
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
                  placeholder={t.library.titlePlaceholder}
                  onChange={(e) => setTitle(e.target.value)}
                  data-testid="new-song-title"
                  className="min-h-[44px] w-full rounded-[10px] border border-[#D1D5DB] bg-white px-3.5 text-[14px] text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#2F7D5B]"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-semibold text-[#111827]">
                  {t.manage.songNote}
                </span>
                <textarea
                  id="song-note-input"
                  rows={2}
                  maxLength={MAX_NOTE_LENGTH}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t.library.noteHintPlaceholder}
                  className="w-full rounded-[10px] border border-[#D1D5DB] bg-white px-3.5 py-2.5 text-[14px] text-[#111827] resize-none focus:outline-none focus:ring-2 focus:ring-[#2F7D5B]"
                />
                <span className="text-[12px] text-[#5F6672]">
                  {t.library.charsRemaining.replace(
                    "{count}",
                    String(MAX_NOTE_LENGTH - note.length)
                  )}
                </span>
              </label>

              <div
                data-testid="new-song-dropzone"
                role="button"
                tabIndex={saving ? -1 : 0}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!saving) setIsDragging(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  if (!saving) addFiles(e.dataTransfer.files);
                }}
                onClick={() => !saving && fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (!saving && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`border-2 border-dashed rounded-[14px] p-6 text-center cursor-pointer transition-colors ${
                  isDragging
                    ? "border-[#2F7D5B] bg-[#EAF4EE]"
                    : "border-[#D1D5DB] bg-[#FAFAFA] hover:bg-[#F3F5F4]"
                }`}
              >
                <input
                  ref={fileInputRef}
                  data-testid="new-song-file-input"
                  type="file"
                  multiple
                  accept=".pdf,.mp3,.m4a,.wav,.flac,.ogg,application/pdf,audio/*"
                  className="hidden"
                  disabled={saving}
                  onChange={(e) => {
                    addFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
                <div className="flex flex-col items-center gap-1.5">
                  <UploadCloud className="w-6 h-6 text-[#1F6B4A]" aria-hidden="true" />
                  <p className="text-[15px] font-semibold text-[#111827] m-0">
                    {t.library.dropFilesPrefix}{" "}
                    <span className="text-[#1F6B4A] underline">
                      {t.library.dropFilesPickAction}
                    </span>
                  </p>
                  <p className="text-[13px] text-[#5F6672] m-0">
                    {t.library.dropFilesHint}
                  </p>
                </div>
              </div>

              {stagedFiles.length > 0 && (
                <div>
                  <p className="text-[13px] font-semibold text-[#111827] mb-2">
                    {t.library.filesAddedCount.replace(
                      "{count}",
                      String(stagedFiles.length)
                    )}
                  </p>
                  <ul className="border border-[#EEF0EF] rounded-[12px] overflow-hidden divide-y divide-[#EEF0EF]">
                    {stagedFiles.map((item) => {
                      const isPdf = item.type === "pdf";
                      return (
                        <li
                          key={item.localId}
                          data-testid="new-song-staged-file"
                          className="flex flex-wrap sm:flex-nowrap items-center gap-3 px-4 py-3 bg-white"
                        >
                          <span className="text-[#1F6B4A] shrink-0">
                            {isPdf ? (
                              <FileText className="w-5 h-5" aria-hidden="true" />
                            ) : (
                              <Music className="w-5 h-5" aria-hidden="true" />
                            )}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="text-[14px] font-semibold text-[#111827] truncate m-0">
                              {item.file.name}
                            </p>
                            <p className="text-[12px] text-[#5F6672] m-0">
                              {formatFileSize(item.file.size)}
                            </p>
                          </div>
                          <select
                            aria-label={item.file.name}
                            value={resolveFileSelectionValue(item, voices)}
                            onChange={(e) => handleTypeChange(item.localId, e.target.value)}
                            className={`min-h-[36px] w-[160px] rounded-[8px] border px-2.5 text-[13px] font-medium bg-white ${
                              item.label
                                ? "border-[#D1D5DB] text-[#111827]"
                                : "border-[#9CA3AF] text-[#4B5563]"
                            }`}
                          >
                            <option value="">{t.library.chooseFileType}</option>
                            {isPdf ? (
                              <>
                                <option value="PDF">{t.library.sheetMusicLabel}</option>
                                <option value="label:Other">{t.audioLabels.Other}</option>
                              </>
                            ) : (
                              <>
                                {voices.map((v) => (
                                  <option
                                    key={v.id}
                                    value={`voice:${v.id}:${voiceAudioLabel(v)}`}
                                  >
                                    {v.name}
                                  </option>
                                ))}
                                {(["Soprano", "Alto", "Tenor", "Bass"] as AudioLabel[])
                                  .filter((lbl) => !voices.some((v) => voiceAudioLabel(v) === lbl))
                                  .map((lbl) => (
                                    <option key={lbl} value={`label:${lbl}`}>
                                      {t.audioLabels[lbl]}
                                    </option>
                                  ))}
                                <option value="label:Full">{t.audioLabels.Full}</option>
                                <option value="label:Instrumental">
                                  {t.audioLabels.Instrumental}
                                </option>
                                <option value="label:Other">{t.audioLabels.Other}</option>
                              </>
                            )}
                          </select>
                          <div className="w-[120px] shrink-0">
                            <span
                              className={`inline-flex items-center px-2.5 py-[3px] rounded-full text-[12px] font-semibold whitespace-nowrap ${
                                item.recognized && item.label
                                  ? "bg-[#EAF4EE] text-[#1F6B4A]"
                                  : "bg-[#F1F2F1] text-[#4B5563]"
                              }`}
                            >
                              {item.recognized && item.label
                                ? t.library.recognizedBadge
                                : t.library.unrecognizedBadge}
                            </span>
                          </div>
                          <button
                            type="button"
                            aria-label={t.common.delete}
                            onClick={() => removeFile(item.localId)}
                            className="p-2 text-[#9B2C2C] hover:bg-[#FDECEA] rounded-lg shrink-0"
                          >
                            <X className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </form>
          </section>

          <aside className="flex-[1_1_320px] min-w-0 flex flex-col gap-5">
            <section className="bg-white border border-[#E5E7E6] rounded-[16px] p-6">
              <h2 className="text-[16px] font-semibold text-[#111827] mb-2.5">
                {t.library.howItWorksTitle}
              </h2>
              <ul className="list-none m-0 p-0 flex flex-col gap-2 text-[14px] text-[#374151] leading-relaxed">
                <li>{t.library.howItWorksStorage}</li>
                <li>{t.library.howItWorksOpus}</li>
                <li>{t.library.howItWorksDraft}</li>
              </ul>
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
