import type { Choir, Presentation, Song } from "@/shared/domain/entities/choir";
import type { SongFile } from "@/shared/domain/entities/song-file";
import { ValidationError } from "@/shared/domain/errors/domain.error";
import type { IChoirRepository } from "@/shared/domain/interfaces/ichoir.repository";
import type { IFileStorage } from "@/shared/domain/interfaces/ifile.storage";
import type { IPresentationRepository } from "@/shared/domain/interfaces/ipresentation.repository";
import type { ISongRepository } from "@/shared/domain/interfaces/isong.repository";
import {
  validateStandardHierarchy,
  type StandardHierarchyTree,
  type StandardPdfItem,
  type StandardSongFolder,
} from "@/shared/domain/services/folder-hierarchy-parser.service";
import { validateFileUpload } from "@/shared/domain/services/song.service";
import {
  sanitizeFolderName,
  toSnakeFolderName,
} from "@/shared/domain/services/storage-path.service";

export const STANDALONE_PRESENTATION_NAME = "Acervo Geral";

export interface ImportFolderInput {
  choirSlug: string;
  tree: StandardHierarchyTree;
  published?: boolean;
}

export interface ImportFolderResult {
  choir: Choir;
  presentation: Presentation;
  songs: Song[];
  uploadedCount: number;
}

interface UploadedPdfRef {
  item: StandardPdfItem;
  storageKey: string;
  matchedSongIds: Set<string>;
}

function normalizeName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function stripPdfExtension(fileName: string): string {
  return fileName.replace(/\.pdf$/i, "");
}

function doesPdfMatchSong(pdfFileName: string, song: StandardSongFolder): boolean {
  const pdfSlug = toSnakeFolderName(stripPdfExtension(pdfFileName));
  const songSlug = toSnakeFolderName(song.title);
  const folderSlug = toSnakeFolderName(song.folderName);
  return Boolean(pdfSlug && (pdfSlug === songSlug || pdfSlug === folderSlug));
}

function createSongPdfFile(
  songId: string,
  pdf: StandardPdfItem,
  storageKey: string,
  uploadedAt: string
): SongFile {
  return {
    id: crypto.randomUUID(),
    songId,
    type: "pdf",
    label: "PDF",
    fileName: sanitizeFolderName(pdf.fileName) || pdf.fileName,
    storageKey,
    mimeType: "application/pdf",
    sizeBytes: pdf.sizeBytes,
    active: true,
    uploadedAt,
  };
}

export class ImportFolderUseCase {
  constructor(
    private readonly choirRepo: IChoirRepository,
    private readonly presentationRepo: IPresentationRepository,
    private readonly songRepo: ISongRepository,
    private readonly storage: IFileStorage
  ) {}

  async execute(input: ImportFolderInput): Promise<ImportFolderResult> {
    const validation = validateStandardHierarchy(input.tree);
    if (!validation.valid) {
      throw new ValidationError(validation.errors.join(" "));
    }

    const choir = await this.choirRepo.findBySlug(input.choirSlug);
    if (!choir) {
      throw new ValidationError(`Choir not found: ${input.choirSlug}`);
    }

    const presentation = await this.resolvePresentation(choir.id, input.tree);
    const safeRoot = sanitizeFolderName(input.tree.rootFolderName);
    let uploadedCount = 0;

    const lyricsRefs: UploadedPdfRef[] = [];
    for (const pdf of input.tree.lyricsPdfs) {
      validateFileUpload("pdf", pdf.sizeBytes);
      const safeFile = sanitizeFolderName(pdf.fileName) || pdf.fileName;
      const storageKey = `${safeRoot}/Letras/${safeFile}`;
      if (pdf.file) {
        await this.storage.put(storageKey, pdf.file);
        uploadedCount += 1;
      }
      lyricsRefs.push({ item: pdf, storageKey, matchedSongIds: new Set() });
    }

    const sheetRefs: UploadedPdfRef[] = [];
    for (const pdf of input.tree.sheetPdfs) {
      validateFileUpload("pdf", pdf.sizeBytes);
      const safeFile = sanitizeFolderName(pdf.fileName) || pdf.fileName;
      const storageKey = `${safeRoot}/Partituras/${safeFile}`;
      if (pdf.file) {
        await this.storage.put(storageKey, pdf.file);
        uploadedCount += 1;
      }
      sheetRefs.push({ item: pdf, storageKey, matchedSongIds: new Set() });
    }

    const now = new Date().toISOString();
    const published = input.published ?? true;
    const savedSongs: Song[] = [];

    for (const songFolder of input.tree.songs) {
      const songId = crypto.randomUUID();
      const safeSongFolder =
        sanitizeFolderName(songFolder.folderName) ||
        toSnakeFolderName(songFolder.title) ||
        "untitled";
      const songFiles: SongFile[] = [];

      for (const ref of lyricsRefs) {
        if (doesPdfMatchSong(ref.item.fileName, songFolder)) {
          ref.matchedSongIds.add(songId);
          songFiles.push(createSongPdfFile(songId, ref.item, ref.storageKey, now));
        }
      }

      for (const ref of sheetRefs) {
        const matchesSpecificSong = input.tree.songs.some((candidate) =>
          doesPdfMatchSong(ref.item.fileName, candidate)
        );
        if (!matchesSpecificSong || doesPdfMatchSong(ref.item.fileName, songFolder)) {
          ref.matchedSongIds.add(songId);
          songFiles.push(createSongPdfFile(songId, ref.item, ref.storageKey, now));
        }
      }

      for (const pdf of songFolder.pdfs ?? []) {
        validateFileUpload("pdf", pdf.sizeBytes);
        const safeFile = sanitizeFolderName(pdf.fileName) || pdf.fileName;
        const storageKey =
          input.tree.mode === "theme"
            ? `${safeRoot}/${safeSongFolder}/${safeFile}`
            : `${safeSongFolder}/${safeFile}`;
        if (pdf.file) {
          await this.storage.put(storageKey, pdf.file);
          uploadedCount += 1;
        }
        songFiles.push(createSongPdfFile(songId, pdf, storageKey, now));
      }

      for (const track of songFolder.tracks) {
        const safeTrackFile =
          sanitizeFolderName(track.standardizedFileName) || track.standardizedFileName;
        const storageKey =
          input.tree.mode === "theme"
            ? `${safeRoot}/${safeSongFolder}/${safeTrackFile}`
            : `${safeSongFolder}/${safeTrackFile}`;

        if (track.file) {
          await this.storage.put(storageKey, track.file);
          uploadedCount += 1;
        }

        songFiles.push({
          id: crypto.randomUUID(),
          songId,
          type: "audio",
          label: track.label,
          fileName: safeTrackFile,
          storageKey,
          mimeType: track.mimeType,
          sizeBytes: track.sizeBytes,
          active: true,
          uploadedAt: now,
        });
      }

      const song: Song = {
        id: songId,
        choirId: choir.id,
        presentationId: presentation.id,
        title: songFolder.title.trim(),
        note: null,
        published,
        createdAt: now,
        updatedAt: now,
        files: songFiles,
      };

      await this.songRepo.save(song);
      savedSongs.push(song);
    }

    return {
      choir,
      presentation,
      songs: savedSongs,
      uploadedCount,
    };
  }

  private async resolvePresentation(
    choirId: string,
    tree: StandardHierarchyTree
  ): Promise<Presentation> {
    const existingList = await this.presentationRepo.listByChoir(choirId);
    const targetName =
      tree.mode === "theme"
        ? sanitizeFolderName(tree.rootFolderName)
        : STANDALONE_PRESENTATION_NAME;

    const existing = existingList.find(
      (item) => normalizeName(item.name) === normalizeName(targetName)
    );
    if (existing) {
      return existing;
    }

    const presentation: Presentation = {
      id: crypto.randomUUID(),
      choirId,
      name: targetName,
      status: "current",
      order: existingList.length,
      driveUrl: null,
    };
    await this.presentationRepo.save(presentation);
    return presentation;
  }
}
