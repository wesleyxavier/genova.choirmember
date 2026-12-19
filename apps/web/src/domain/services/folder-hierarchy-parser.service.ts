import { AUDIO_LABELS, type AudioLabel } from "../constants/choir.constants";
import type { Song } from "../entities/choir";
import { sanitizeFolderName, toSnakeFolderName } from "./storage-path.service";

export type StandardHierarchyMode = "theme" | "standalone";

export interface FolderImportEntry {
  relativePath: string;
  fileName?: string;
  sizeBytes?: number;
  file?: File;
  storageKey?: string;
}

export interface StandardPdfItem {
  id: string;
  fileName: string;
  originalPath: string;
  sizeBytes: number;
  file?: File;
  storageKey?: string;
}

export interface StandardTrackItem {
  id: string;
  label: AudioLabel;
  originalFileName: string;
  standardizedFileName: string;
  originalPath: string;
  sizeBytes: number;
  mimeType: string;
  file?: File;
  storageKey?: string;
}

export interface StandardSongFolder {
  id: string;
  folderName: string;
  title: string;
  tracks: StandardTrackItem[];
  pdfs?: StandardPdfItem[];
}

export interface StandardHierarchyTree {
  mode: StandardHierarchyMode;
  rootFolderName: string;
  lyricsPdfs: StandardPdfItem[];
  sheetPdfs: StandardPdfItem[];
  songs: StandardSongFolder[];
}

export interface HierarchyValidationResult {
  valid: boolean;
  errors: string[];
}

export interface ParseHierarchyOptions {
  mode?: StandardHierarchyMode;
}

const AUDIO_EXTENSIONS = new Set([
  "mp3",
  "mp4",
  "m4a",
  "wav",
  "ogg",
  "aac",
  "webm",
  "flac",
]);

const VOICE_TOKEN_MAP: Array<{ tokens: string[]; label: AudioLabel }> = [
  { tokens: ["soprano", "sopranos"], label: "Soprano" },
  { tokens: ["contralto", "contraltos", "alto", "altos"], label: "Alto" },
  { tokens: ["tenor", "tenores"], label: "Tenor" },
  { tokens: ["baritono", "baritonos", "baixo", "baixos", "bass"], label: "Bass" },
  { tokens: ["playback", "instrumental"], label: "Instrumental" },
  { tokens: ["tutti", "cd", "completa", "completo", "full"], label: "Full" },
];

const ALL_VOICE_TOKENS = VOICE_TOKEN_MAP.flatMap((entry) => entry.tokens);

function normalizeMatchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function hasWordToken(normalized: string, tokens: string[]): boolean {
  return tokens.some((token) =>
    new RegExp(`(?:^|[^a-z0-9])${token}(?:$|[^a-z0-9])`).test(normalized)
  );
}

function detectVoiceLabel(value: string): AudioLabel | null {
  const normalized = normalizeMatchText(value);
  for (const entry of VOICE_TOKEN_MAP) {
    if (hasWordToken(normalized, entry.tokens)) {
      return entry.label;
    }
  }
  return null;
}

function isVoiceFolderName(folderName: string): boolean {
  return detectVoiceLabel(folderName) !== null;
}

function isLyricsFolderName(folderName: string): boolean {
  const normalized = normalizeMatchText(folderName);
  return hasWordToken(normalized, ["letra", "letras", "lyrics", "lyric"]);
}

function isSheetFolderName(folderName: string): boolean {
  const normalized = normalizeMatchText(folderName);
  return hasWordToken(normalized, [
    "partitura",
    "partituras",
    "score",
    "scores",
    "sheet",
    "sheets",
  ]);
}

function getExtension(fileName: string): string {
  const idx = fileName.lastIndexOf(".");
  if (idx === -1 || idx === fileName.length - 1) return "";
  return fileName.slice(idx + 1).toLowerCase();
}

function stripExtension(fileName: string): string {
  const idx = fileName.lastIndexOf(".");
  return idx === -1 ? fileName : fileName.slice(0, idx);
}

function inferMimeType(ext: string, file?: File): string {
  if (file?.type) return file.type;
  switch (ext) {
    case "mp4":
      return "audio/mp4";
    case "m4a":
      return "audio/mp4";
    case "wav":
      return "audio/wav";
    case "ogg":
      return "audio/ogg";
    case "aac":
      return "audio/aac";
    case "webm":
      return "audio/webm";
    case "flac":
      return "audio/flac";
    default:
      return "audio/mpeg";
  }
}

export function extractSongTitleFromFileName(fileName: string): string {
  let base = stripExtension(fileName).trim();
  base = base.replace(/^\d+\s*[-._)]\s*/, "");

  const tokenGroup = ALL_VOICE_TOKENS.join("|");
  const trailingVoiceRegex = new RegExp(
    `\\s*(?:[-–_]|\\(|\\[)\\s*(?:${tokenGroup})\\s*(?:\\)|\\])?$`,
    "i"
  );
  const leadingVoiceRegex = new RegExp(`^(?:${tokenGroup})\\s*[-–_]\\s*`, "i");

  const strippedTrailing = base.replace(trailingVoiceRegex, "").trim();
  const strippedBoth = strippedTrailing.replace(leadingVoiceRegex, "").trim();

  return strippedBoth || base || "Untitled";
}

export function getNaipePrefix(label: AudioLabel): string {
  return AUDIO_LABELS.includes(label) ? toSnakeFolderName(label) : "full";
}

export function buildStandardizedTrackFileName(
  label: AudioLabel,
  songTitle: string,
  extension: string
): string {
  const naipePrefix = getNaipePrefix(label);
  const songSlug = toSnakeFolderName(songTitle) || "untitled";
  const safeExt = extension.replace(/^\./, "").toLowerCase() || "mp3";
  return `${naipePrefix}_${songSlug}.${safeExt}`;
}

function splitSegments(relativePath: string, rootName: string): string[] {
  const parts = relativePath
    .replace(/\\/g, "/")
    .split("/")
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && part !== ".");

  if (
    parts.length > 1 &&
    normalizeMatchText(parts[0]) === normalizeMatchText(rootName)
  ) {
    return parts.slice(1);
  }
  return parts;
}

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

interface ParsedAudioEntry {
  entry: FolderImportEntry;
  fileName: string;
  ext: string;
  folders: string[];
  extractedTitle: string;
  label: AudioLabel;
  sizeBytes: number;
}

export function parseToStandardHierarchy(
  rootName: string,
  entries: FolderImportEntry[],
  options?: ParseHierarchyOptions
): StandardHierarchyTree {
  const cleanRoot = sanitizeFolderName(rootName) || "imported_folder";
  const lyricsPdfs: StandardPdfItem[] = [];
  const sheetPdfs: StandardPdfItem[] = [];
  const audioEntries: ParsedAudioEntry[] = [];
  const songScopedPdfs: Array<{ folder: string; item: StandardPdfItem }> = [];

  for (const entry of entries) {
    const segments = splitSegments(entry.relativePath, cleanRoot);
    if (segments.length === 0) continue;

    const fileName = entry.fileName?.trim() || segments[segments.length - 1];
    const folders = segments.slice(0, -1);
    const ext = getExtension(fileName);
    const sizeBytes = entry.sizeBytes ?? entry.file?.size ?? 0;

    if (ext === "pdf") {
      const pdfItem: StandardPdfItem = {
        id: createId("pdf"),
        fileName,
        originalPath: entry.relativePath,
        sizeBytes,
        file: entry.file,
        storageKey: entry.storageKey,
      };

      const inLyricsFolder = folders.some(isLyricsFolderName);
      const inSheetFolder = folders.some(isSheetFolderName);
      const normalizedFile = normalizeMatchText(fileName);

      if (inLyricsFolder || hasWordToken(normalizedFile, ["letra", "letras", "lyrics"])) {
        lyricsPdfs.push(pdfItem);
      } else if (
        inSheetFolder ||
        folders.length === 0 ||
        hasWordToken(normalizedFile, ["partitura", "partituras", "score", "sheet"])
      ) {
        sheetPdfs.push(pdfItem);
      } else {
        const songFolder = folders[folders.length - 1];
        if (isVoiceFolderName(songFolder)) {
          sheetPdfs.push(pdfItem);
        } else {
          songScopedPdfs.push({ folder: songFolder, item: pdfItem });
        }
      }
      continue;
    }

    if (!AUDIO_EXTENSIONS.has(ext)) {
      continue;
    }

    const label =
      detectVoiceLabel(fileName) ??
      folders.reduce<AudioLabel | null>(
        (found, folder) => found ?? detectVoiceLabel(folder),
        null
      ) ??
      "Full";

    audioEntries.push({
      entry,
      fileName,
      ext,
      folders,
      extractedTitle: extractSongTitleFromFileName(fileName),
      label,
      sizeBytes,
    });
  }

  const folderDistinctTitles = new Map<string, Set<string>>();
  for (const item of audioEntries) {
    if (item.folders.length === 0) continue;
    const immediateFolder = item.folders[item.folders.length - 1];
    if (isVoiceFolderName(immediateFolder)) continue;

    const key = normalizeMatchText(immediateFolder);
    if (!folderDistinctTitles.has(key)) {
      folderDistinctTitles.set(key, new Set());
    }
    folderDistinctTitles.get(key)!.add(toSnakeFolderName(item.extractedTitle));
  }

  const songMap = new Map<string, StandardSongFolder>();

  for (const item of audioEntries) {
    let songTitle = item.extractedTitle;

    if (item.folders.length > 0) {
      const immediateFolder = item.folders[item.folders.length - 1];
      const parentFolder =
        item.folders.length > 1 ? item.folders[item.folders.length - 2] : null;

      if (isVoiceFolderName(immediateFolder)) {
        if (parentFolder && !isVoiceFolderName(parentFolder)) {
          const parentKey = normalizeMatchText(parentFolder);
          const parentTitles = folderDistinctTitles.get(parentKey);
          if (!parentTitles || parentTitles.size <= 1) {
            songTitle = parentFolder;
          }
        }
      } else {
        const folderKey = normalizeMatchText(immediateFolder);
        const distinctCount = folderDistinctTitles.get(folderKey)?.size ?? 1;
        if (distinctCount <= 1) {
          songTitle = immediateFolder;
        }
      }
    }

    const folderName = toSnakeFolderName(songTitle) || "untitled";
    let songFolder = songMap.get(folderName);
    if (!songFolder) {
      songFolder = {
        id: createId("song"),
        folderName,
        title: songTitle,
        tracks: [],
        pdfs: [],
      };
      songMap.set(folderName, songFolder);
    }

    const standardizedFileName = buildStandardizedTrackFileName(
      item.label,
      songFolder.title,
      item.ext
    );

    songFolder.tracks.push({
      id: createId("track"),
      label: item.label,
      originalFileName: item.fileName,
      standardizedFileName,
      originalPath: item.entry.relativePath,
      sizeBytes: item.sizeBytes,
      mimeType: inferMimeType(item.ext, item.entry.file),
      file: item.entry.file,
      storageKey: item.entry.storageKey,
    });
  }

  for (const { folder, item } of songScopedPdfs) {
    const folderKey = toSnakeFolderName(folder) || "untitled";
    const songFolder = songMap.get(folderKey);
    if (songFolder) {
      songFolder.pdfs = [...(songFolder.pdfs ?? []), item];
    } else {
      sheetPdfs.push(item);
    }
  }

  const detectedMode: StandardHierarchyMode =
    options?.mode ??
    (lyricsPdfs.length > 0 || sheetPdfs.length > 0 ? "theme" : "standalone");

  return {
    mode: detectedMode,
    rootFolderName: cleanRoot,
    lyricsPdfs,
    sheetPdfs,
    songs: Array.from(songMap.values()),
  };
}

function isValidSingleFolderName(name: string): boolean {
  const trimmed = name.trim();
  if (!trimmed || trimmed === "." || trimmed === "..") {
    return false;
  }
  if (/[/\\]/.test(trimmed)) {
    return false;
  }
  if (/[:*?"<>|]/.test(trimmed)) {
    return false;
  }
  return true;
}

export function validateStandardHierarchy(
  tree: StandardHierarchyTree
): HierarchyValidationResult {
  const errors: string[] = [];

  if (!isValidSingleFolderName(tree.rootFolderName)) {
    errors.push("Root folder name is invalid or nested.");
  }

  if (
    tree.mode === "theme" &&
    tree.lyricsPdfs.length === 0 &&
    tree.sheetPdfs.length === 0
  ) {
    errors.push("Theme mode requires at least one lyrics or sheet PDF.");
  }

  for (const song of tree.songs) {
    if (!song.title.trim()) {
      errors.push("Every song must have a non-empty title.");
    }
    if (!isValidSingleFolderName(song.folderName)) {
      errors.push(`Invalid or nested song folder name: "${song.folderName}".`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function hasMissingStandalonePdfs(song: Song): boolean {
  return !(song.files ?? []).some((file) => file.type === "pdf" && file.active);
}
