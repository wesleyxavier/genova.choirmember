import type { AudioLabel, FileType } from "../constants/choir.constants";
import type { ChoirVoice } from "../entities/choir";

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

const SUPPORTED_UPLOAD_AUDIO_EXTS = new Set(["mp3", "m4a", "wav", "flac", "ogg"]);

export interface SongUploadClassification {
  recognized: boolean;
  type: FileType | null;
  label: "PDF" | AudioLabel | null;
  voiceId?: string;
}

/** Checks whether a file has an accepted PDF or audio extension/MIME for manual upload (R7). */
export function isSupportedSongUploadFile(file: Pick<File, "name" | "type">): boolean {
  const name = file.name.trim().toLowerCase();
  const ext = name.includes(".") ? name.split(".").pop() ?? "" : "";
  if (ext === "pdf" || file.type === "application/pdf") {
    return true;
  }
  if (SUPPORTED_UPLOAD_AUDIO_EXTS.has(ext)) {
    return true;
  }
  return [
    "audio/mpeg",
    "audio/mp3",
    "audio/mp4",
    "audio/x-m4a",
    "audio/wav",
    "audio/x-wav",
    "audio/flac",
    "audio/x-flac",
    "audio/ogg",
  ].includes(file.type.toLowerCase());
}

function voiceDefaultAudioLabel(voice: ChoirVoice): AudioLabel {
  const norm = normalizeForMatch(voice.name);
  if (norm.includes("soprano")) return "Soprano";
  if (norm.includes("contralto") || norm.includes("alto")) return "Alto";
  if (norm.includes("tenor")) return "Tenor";
  if (norm.includes("baixo") || norm.includes("baritono") || norm.includes("bass")) return "Bass";
  return "Soprano";
}

/** Classifies a manually added upload file by choir voices/aliases or fixed labels, returning recognized=false when unknown. */
export function classifySongUploadFile(
  fileName: string,
  voices: ChoirVoice[] = []
): SongUploadClassification {
  const normalized = normalizeForMatch(fileName);
  const ext = normalized.includes(".") ? normalized.split(".").pop() ?? "" : "";

  if (ext === "pdf") {
    return { recognized: true, type: "pdf", label: "PDF" };
  }

  for (const voice of voices) {
    if (!voice.active) continue;
    const tokens = [
      voice.name,
      voice.abbr,
      ...(voice.aliases ?? []),
    ]
      .map((item) => normalizeForMatch(item))
      .filter((item) => item.length >= 2);
    if (hasToken(normalized, tokens)) {
      return {
        recognized: true,
        type: "audio",
        label: voiceDefaultAudioLabel(voice),
        voiceId: voice.id,
      };
    }
  }

  const voiceResult = (label: AudioLabel): SongUploadClassification => {
    const matchedVoice = voices.find(
      (v) => v.active && voiceDefaultAudioLabel(v) === label
    );
    return {
      recognized: true,
      type: "audio",
      label,
      voiceId: matchedVoice?.id,
    };
  };

  if (hasToken(normalized, ["soprano", "sopranos"])) {
    return voiceResult("Soprano");
  }
  if (hasToken(normalized, ["contralto", "contraltos", "alto", "altos"])) {
    return voiceResult("Alto");
  }
  if (hasToken(normalized, ["tenor", "tenores"])) {
    return voiceResult("Tenor");
  }
  if (hasToken(normalized, ["baritono", "baritonos", "baixo", "baixos", "bass"])) {
    return voiceResult("Bass");
  }
  if (hasToken(normalized, ["playback", "instrumental"])) {
    return { recognized: true, type: "audio", label: "Instrumental" };
  }
  if (hasToken(normalized, ["tutti", "cd", "completa", "completo", "full", "todos"])) {
    return { recognized: true, type: "audio", label: "Full" };
  }

  return { recognized: false, type: "audio", label: null };
}
