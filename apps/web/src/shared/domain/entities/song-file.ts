import type { AudioLabel, FileType } from "../constants/choir.constants";

export interface SongFileVariant {
  storageKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface SongFileConversion {
  status: "pending" | "processing" | "done" | "failed";
  error?: string;
  updatedAt?: string;
}

export interface SongFileSource {
  provider: "google-drive" | "dropbox" | "local" | "upload";
  externalId?: string;
  path?: string;
}

export interface SongFile {
  id: string;
  songId: string;
  type: FileType;
  label: "PDF" | AudioLabel;
  voiceId?: string;
  fileName: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  /** Audio length in seconds, read in the browser when the file was sent. */
  durationSec?: number;
  active: boolean;
  uploadedAt: string;
  original?: SongFileVariant;
  opus?: SongFileVariant;
  version?: number;
  conversion?: SongFileConversion;
  source?: SongFileSource;
}
