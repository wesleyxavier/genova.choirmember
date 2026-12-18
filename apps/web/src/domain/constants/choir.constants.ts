export type AudioLabel =
  | "Full"
  | "Instrumental"
  | "Soprano"
  | "Alto"
  | "Tenor"
  | "Bass"
  | "Other";

export type FileType = "pdf" | "audio";

export type PresentationStatus =
  | "current"
  | "past"
  | "preparacao"
  | "publicada"
  | "realizada"
  | "arquivada";

export type UserRole = "conductor" | "chorister";

export const AUDIO_LABELS: AudioLabel[] = [
  "Full",
  "Instrumental",
  "Soprano",
  "Alto",
  "Tenor",
  "Bass",
  "Other",
];

export const MAX_PDF_BYTES = 10 * 1024 * 1024;
export const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
export const MAX_NOTE_LENGTH = 200;
