import { MAX_AUDIO_BYTES, MAX_PDF_BYTES, type FileType } from "../constants/choir.constants";
import type { SongFile } from "../entities/song-file";
import type { Presentation, Song } from "../entities/choir";
import { FileLimitError } from "../errors/domain.error";

export function normalizeSearchText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export type SongStatus = "ready" | "no_pdf" | "no_audio" | "draft";

export function computeSongStatus(song: Pick<Song, "published" | "files">): SongStatus {
  if (!song.published) return "draft";
  const activeFiles = (song.files ?? []).filter((f) => f.active);
  const hasPdf = activeFiles.some((f) => f.type === "pdf");
  const hasAudio = activeFiles.some((f) => f.type === "audio");
  if (!hasPdf && !hasAudio) return "draft";
  if (!hasPdf) return "no_pdf";
  if (!hasAudio) return "no_audio";
  return "ready";
}

export interface PendingSong {
  songId: string;
  title: string;
  status: Exclude<SongStatus, "ready">;
}

export function listPendingAttention(songs: Song[]): PendingSong[] {
  return songs
    .map((song) => ({
      songId: song.id,
      title: song.title,
      status: computeSongStatus(song),
    }))
    .filter((item): item is PendingSong => item.status !== "ready");
}

export function classifySongBadge(
  createdAt: string,
  updatedAt: string,
  lastVisitIso: string | null,
  alreadyOpened: boolean
): "new" | "updated" | null {
  if (alreadyOpened) return null;
  if (!lastVisitIso) return "new";

  const last = new Date(lastVisitIso).getTime();
  const created = new Date(createdAt).getTime();
  const updated = new Date(updatedAt).getTime();

  if (created > last) return "new";
  if (updated > last) return "updated";
  return null;
}

export function validateFileUpload(type: FileType, sizeBytes: number): void {
  const limit = type === "pdf" ? MAX_PDF_BYTES : MAX_AUDIO_BYTES;
  if (sizeBytes > limit) {
    throw new FileLimitError("File must be at most 4.5 MB.");
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function summarizeAudioTracks(files: SongFile[]): string {
  const audios = (files ?? []).filter((f) => f.type === "audio" && f.active);
  if (audios.length === 0) return "";
  return audios.map((f) => f.label).join(" • ");
}

/** Returns all active presentations linked to a song via `presentation.songs[]` (with legacy `song.presentationId` fallback). */
export function getPresentationsForSong(
  song: Pick<Song, "id" | "presentationId">,
  presentations: Presentation[]
): Presentation[] {
  return presentations.filter(
    (p) =>
      (p.songs ?? []).some((ref) => ref.songId === song.id) ||
      (song.presentationId ? p.id === song.presentationId : false)
  );
}
