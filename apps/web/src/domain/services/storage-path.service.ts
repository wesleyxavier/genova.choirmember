import type { AudioLabel, FileType } from "../constants/choir.constants";

export interface BuildHumanStorageKeyInput {
  presentationFolder?: string;
  presentationName?: string;
  songFolder?: string;
  songTitle: string;
  label: "PDF" | AudioLabel | string;
  fileName: string;
}

export interface DetectedVoiceLabelResult {
  type: FileType;
  label: "PDF" | AudioLabel;
}

export function sanitizeFolderName(name: string): string {
  return name.replace(/[/\\:*?"<>|]/g, "").trim();
}

export function toSnakeFolderName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function buildHumanStorageKey(input: BuildHumanStorageKeyInput): string {
  const safePresentation = input.presentationFolder?.trim()
    ? sanitizeFolderName(input.presentationFolder)
    : input.presentationName?.trim()
      ? toSnakeFolderName(input.presentationName)
      : "";
  const safeSongFolder = input.songFolder?.trim()
    ? sanitizeFolderName(input.songFolder)
    : toSnakeFolderName(input.songTitle) || "untitled";
  const safeLabel = sanitizeFolderName(input.label);
  const safeFileName = sanitizeFolderName(input.fileName);

  const leaf = safeLabel ? `${safeLabel} - ${safeFileName}` : safeFileName;

  if (safePresentation) {
    return `${safePresentation}/${safeSongFolder}/${leaf}`;
  }

  return `${safeSongFolder}/${leaf}`;
}

function normalizeForMatch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function hasToken(normalized: string, tokens: string[]): boolean {
  return tokens.some((token) =>
    new RegExp(`(?:^|[^a-z0-9])${token}(?:$|[^a-z0-9])`).test(normalized)
  );
}

export function detectVoiceLabelFromPath(pathOrName: string): DetectedVoiceLabelResult {
  const normalized = normalizeForMatch(pathOrName);

  if (/\.pdf(\?.*)?$/i.test(normalized)) {
    return { type: "pdf", label: "PDF" };
  }

  if (hasToken(normalized, ["soprano"])) {
    return { type: "audio", label: "Soprano" };
  }

  if (hasToken(normalized, ["contralto", "alto"])) {
    return { type: "audio", label: "Alto" };
  }

  if (hasToken(normalized, ["tenor"])) {
    return { type: "audio", label: "Tenor" };
  }

  if (hasToken(normalized, ["baritono", "baixo", "bass"])) {
    return { type: "audio", label: "Bass" };
  }

  if (hasToken(normalized, ["playback", "instrumental"])) {
    return { type: "audio", label: "Instrumental" };
  }

  if (hasToken(normalized, ["tutti", "cd", "completa", "completo", "full"])) {
    return { type: "audio", label: "Full" };
  }

  return { type: "audio", label: "Full" };
}
