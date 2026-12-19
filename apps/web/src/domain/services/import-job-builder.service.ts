import type { Song } from "../entities/choir";
import type { ImportJobRecord, ImportTrackDraft } from "../entities/import-job";
import type {
  StandardHierarchyTree,
  StandardPdfItem,
  StandardSongFolder,
} from "./folder-hierarchy-parser.service";
import { normalizeSearchText } from "./song.service";
import { toSnakeFolderName } from "./storage-path.service";

export interface BuiltImportJob {
  job: ImportJobRecord;
  /** File content by track id. */
  files: Map<string, Blob>;
}

export interface BuildImportJobOptions {
  jobId: string;
  now: string;
  existingSongs: Pick<Song, "id" | "title">[];
  presentationName?: string;
}

function stripNumericPrefix(name: string): string {
  return name.replace(/^\d+\s*[-–._]\s*/, "").trim() || name;
}

function pdfMatchesSong(pdf: StandardPdfItem, song: StandardSongFolder): boolean {
  const pdfSlug = toSnakeFolderName(pdf.fileName.replace(/\.pdf$/i, ""));
  return Boolean(
    pdfSlug &&
      (pdfSlug === toSnakeFolderName(song.title) || pdfSlug === toSnakeFolderName(song.folderName))
  );
}

/** Lyrics go to the song they name; a sheet that names no song goes to all of them. */
function pdfsForSong(tree: StandardHierarchyTree, song: StandardSongFolder): StandardPdfItem[] {
  return [
    ...tree.lyricsPdfs.filter((pdf) => pdfMatchesSong(pdf, song)),
    ...tree.sheetPdfs.filter(
      (pdf) =>
        pdfMatchesSong(pdf, song) || !tree.songs.some((other) => pdfMatchesSong(pdf, other))
    ),
    ...(song.pdfs ?? []),
  ];
}

export function buildImportJob(
  tree: StandardHierarchyTree,
  options: BuildImportJobOptions
): BuiltImportJob {
  const existing = new Map(
    options.existingSongs.map((s) => [normalizeSearchText(s.title), s.id])
  );
  const files = new Map<string, Blob>();

  const songs = tree.songs.map((song, songIndex) => {
    const title = stripNumericPrefix(song.title);
    const tracks: ImportTrackDraft[] = [];

    pdfsForSong(tree, song).forEach((pdf, index) => {
      if (!pdf.file) return;
      const id = `pdf-${songIndex}-${index}`;
      files.set(id, pdf.file);
      tracks.push({
        id,
        fileName: pdf.fileName,
        label: "PDF",
        type: "pdf",
        sizeBytes: pdf.file.size,
        storageKey: pdf.originalPath,
        included: true,
        status: "pending",
      });
    });

    song.tracks.forEach((track, index) => {
      if (!track.file) return;
      const id = `tr-${songIndex}-${index}`;
      files.set(id, track.file);
      tracks.push({
        id,
        fileName: track.originalFileName,
        label: track.label,
        type: "audio",
        sizeBytes: track.file.size,
        storageKey: track.originalPath,
        included: true,
        status: "pending",
      });
    });

    return {
      id: `draft-song-${songIndex}`,
      title,
      included: true,
      targetSongId: existing.get(normalizeSearchText(title)),
      tracks,
    };
  });

  return {
    files,
    job: {
      id: options.jobId,
      source: "local",
      folderPath: tree.rootFolderName,
      folderName: tree.rootFolderName,
      presentationName: options.presentationName,
      status: "review",
      createdAt: options.now,
      updatedAt: options.now,
      errors: [],
      songs,
    },
  };
}
