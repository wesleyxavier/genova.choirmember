import {
  MAX_AUDIO_BYTES,
  MAX_PDF_BYTES,
  type FileType,
} from "@/shared/domain/constants/choir.constants";
import type { Song } from "@/shared/domain/entities/choir";
import type { SongFile } from "@/shared/domain/entities/song-file";
import {
  InvalidSongFileError,
  SongNotFoundError,
} from "../../../domain/errors/song-file.errors";
import type { IFileStore } from "../../../domain/interfaces/file-store.interface";
import type {
  AttachFileResult,
  ISongFileRepository,
  SongFileReplaceMode,
} from "../../../domain/interfaces/song-file-repository.interface";

export interface AttachSongFileInput {
  songId: string;
  type: string;
  label: string;
  fileName: string;
  mimeType: string;
  content: Uint8Array;
  voiceId?: string;
  /** Stable id supplied by the client. Makes retries of the same file idempotent. */
  fileId?: string;
  replace?: string;
  /** Audio length in seconds, as read by the browser. Ignored when not a positive number. */
  durationSec?: number;
}

const MAX_LABEL_LENGTH = 100;
const MEDIA_MIME_PATTERN = /^(audio|video)\/[\w.+-]+(\s*;\s*[\w.+=-]+)*$/i;

function resolveType(type: string): FileType {
  if (type === "pdf" || type === "audio") return type;
  throw new InvalidSongFileError("File type must be 'pdf' or 'audio'");
}

function resolveMimeType(type: FileType, mimeType: string): string {
  if (type === "pdf") return "application/pdf";
  // The stored value is echoed as Content-Type, so only media types are kept.
  return MEDIA_MIME_PATTERN.test(mimeType) ? mimeType : "audio/mpeg";
}

function resolveDuration(type: FileType, durationSec: number | undefined): number | null {
  if (type !== "audio" || durationSec === undefined) return null;
  return Number.isFinite(durationSec) && durationSec > 0 && durationSec < 86_400
    ? Math.round(durationSec)
    : null;
}

function resolveReplaceMode(replace: string | undefined): SongFileReplaceMode {
  if (replace === undefined || replace === "slot") return "slot";
  if (replace === "same-name") return "same-name";
  throw new InvalidSongFileError("Replace mode must be 'slot' or 'same-name'");
}

export class AttachSongFileUseCase {
  constructor(
    private readonly fileStore: IFileStore,
    private readonly songs: ISongFileRepository,
    private readonly generateId: () => string = () => crypto.randomUUID(),
    private readonly now: () => Date = () => new Date()
  ) {}

  async execute(input: AttachSongFileInput): Promise<Song> {
    const type = resolveType(input.type);
    const mode = resolveReplaceMode(input.replace);
    const rawLabel = input.label.trim();
    const label = type === "pdf" ? (rawLabel === "Other" ? "Other" : "PDF") : rawLabel;
    if (!label || label.length > MAX_LABEL_LENGTH) {
      throw new InvalidSongFileError("File label is required");
    }
    if (!input.fileName.trim()) {
      throw new InvalidSongFileError("File name is required");
    }
    if (input.content.byteLength === 0) {
      throw new InvalidSongFileError("File is empty");
    }
    const maxBytes = type === "pdf" ? MAX_PDF_BYTES : MAX_AUDIO_BYTES;
    if (input.content.byteLength > maxBytes) {
      throw new InvalidSongFileError("File exceeds the 10 MB limit");
    }

    const mimeType = resolveMimeType(type, input.mimeType);
    const durationSec = resolveDuration(type, input.durationSec);
    const stored = await this.fileStore.put({
      content: input.content,
      fileName: input.fileName,
      mimeType,
    });

    let result: AttachFileResult | null;
    try {
      result = await this.songs.attachFile(
        input.songId,
        {
          id: input.fileId?.trim() || this.generateId(),
          songId: input.songId,
          type,
          label: label as SongFile["label"],
          ...(input.voiceId ? { voiceId: input.voiceId } : {}),
          fileName: input.fileName,
          storageKey: stored.key,
          mimeType,
          sizeBytes: stored.size,
          ...(durationSec ? { durationSec } : {}),
          active: true,
          uploadedAt: this.now().toISOString(),
        },
        mode
      );
    } catch (error) {
      await this.discard(stored.key);
      throw error;
    }

    if (!result) {
      await this.discard(stored.key);
      throw new SongNotFoundError(input.songId);
    }
    if (!result.attached) {
      // Retry of a file that is already linked: keep the first copy only.
      await this.discard(stored.key);
    }
    return result.song;
  }

  private async discard(key: string): Promise<void> {
    try {
      await this.fileStore.delete(key);
    } catch (error) {
      console.error(`[files] failed to discard orphan file ${key}`, error);
    }
  }
}
