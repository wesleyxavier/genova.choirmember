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
  /** Legacy single presentation date (YYYY-MM-DD); kept in sync with the first entry of `dates`. */
  date?: string | null;
  /** Dates on which this presentation occurs, sorted YYYY-MM-DD (at least 1 for new presentations). */
  dates?: string[];
  /** Optional start time, as HH:mm. */
  time?: string | null;
  /** Optional inclusive start date (YYYY-MM-DD, Brasília) when the presentation is active for choristers. */
  activeFrom?: string | null;
  /** Optional inclusive end date (YYYY-MM-DD, Brasília) when the presentation is active for choristers. */
  activeUntil?: string | null;
}

export type SongStatus = "rascunho" | "disponivel" | "ativa" | "arquivada";

export interface Song {
  id: string;
  choirId: string;
  presentationId: string;
  title: string;
  titleNorm?: string;
  note: string | null;
  published: boolean;
  status?: SongStatus;
  /** Optional inclusive start date (YYYY-MM-DD, Brasília) for standalone "ativa" release. */
  activeFrom?: string | null;
  /** Optional inclusive end date (YYYY-MM-DD, Brasília) for standalone "ativa" release. */
  activeUntil?: string | null;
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
