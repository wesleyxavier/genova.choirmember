import type { SongFile } from "./song-file";
import type { PresentationStatus } from "../constants/choir.constants";

export interface Choir {
  id: string;
  slug: string;
  name: string;
  church: string;
  conductorNote: string | null;
}

export interface Presentation {
  id: string;
  choirId: string;
  name: string;
  status: PresentationStatus;
  order: number;
  driveUrl: string | null;
}

export interface Song {
  id: string;
  choirId: string;
  presentationId: string;
  title: string;
  note: string | null;
  published: boolean;
  updatedAt: string;
  createdAt: string;
  files: SongFile[];
}
