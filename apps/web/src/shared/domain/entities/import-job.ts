export interface ImportTrackDraft {
  id: string;
  fileName: string;
  label: string;
  type: "pdf" | "audio";
  sizeBytes: number;
  storageKey?: string;
  included: boolean;
  status: "pending" | "done" | "error";
}

export interface ImportSongDraft {
  id: string;
  title: string;
  included: boolean;
  /** Existing song matched when the job was built; only used for the review badge. */
  targetSongId?: string;
  /** Song the files are attached to, persisted so a retry reuses it. */
  resolvedSongId?: string;
  tracks: ImportTrackDraft[];
}

export interface ImportJobRecord {
  id: string;
  source: "google-drive" | "dropbox" | "local";
  folderPath: string;
  folderName: string;
  /** When set, songs created by the job are placed in this presentation. */
  presentationName?: string;
  status: "review" | "running" | "completed" | "partial_error";
  createdAt: string;
  updatedAt: string;
  songs: ImportSongDraft[];
  errors: string[];
}
