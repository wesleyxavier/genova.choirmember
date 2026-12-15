import type { AudioLabel, FileType } from "../constants/choir.constants";

export interface SongFile {
  id: string;
  songId: string;
  type: FileType;
  label: "PDF" | AudioLabel;
  fileName: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  active: boolean;
  uploadedAt: string;
}
