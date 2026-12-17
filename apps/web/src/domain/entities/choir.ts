import type { SongFile } from "./song-file";
import type { PresentationStatus } from "../constants/choir.constants";

export interface ChoirVoice {
  id: string;
  name: string;
  abbr: string;
  aliases: string[];
  order: number;
  active: boolean;
}

export interface Choir {
  id: string;
  slug: string;
  name: string;
  church: string;
  conductorNote: string | null;
  regenteName?: string;
  voices?: ChoirVoice[];
}

export interface PresentationSongRef {
  songId: string;
  order: number;
  note?: string | null;
}

export interface Presentation {
  id: string;
  choirId: string;
  name: string;
  status: PresentationStatus;
  order: number;
  driveUrl: string | null;
  published?: boolean;
  songs?: PresentationSongRef[];
}

export type SongStatus = "rascunho" | "ativa" | "arquivada";

export interface Song {
  id: string;
  choirId: string;
  presentationId: string;
  title: string;
  titleNorm?: string;
  note: string | null;
  published: boolean;
  status?: SongStatus;
  deleteAt?: string | null;
  updatedAt: string;
  createdAt: string;
  files: SongFile[];
}

export interface Notice {
  id: string;
  choirId: string;
  text: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ImportJobStatus = "pending" | "running" | "completed" | "failed";

export interface ImportJob {
  id: string;
  choirId: string;
  source: "google-drive" | "dropbox" | "local";
  folderId?: string;
  folderName?: string;
  status: ImportJobStatus;
  totalFiles: number;
  processedFiles: number;
  createdSongs: number;
  errors: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DriveConnection {
  id: string;
  choirId: string;
  provider: "google-drive" | "dropbox";
  accountEmail?: string;
  rootFolderId?: string;
  refreshTokenEnc: string;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
}
