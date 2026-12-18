import type { AudioLabel, FileType } from "@/shared/domain/constants/choir.constants";
import type { SongFile } from "@/shared/domain/entities/song-file";
import type { IFileStorage } from "@/shared/domain/interfaces/ifile.storage";
import type { ISongRepository } from "@/shared/domain/interfaces/isong.repository";
import { validateFileUpload } from "@/shared/domain/services/song.service";
import { buildHumanStorageKey } from "@/shared/domain/services/storage-path.service";

export interface UploadFileInput {
  songId: string;
  type: FileType;
  label: "PDF" | AudioLabel;
  file: File | Blob;
  fileName: string;
  presentationFolder?: string;
  presentationName?: string;
  songFolder?: string;
}

export class UploadFileUseCase {
  constructor(
    private readonly songRepo: ISongRepository,
    private readonly storage: IFileStorage
  ) {}

  async execute(input: UploadFileInput): Promise<SongFile> {
    validateFileUpload(input.type, input.file.size);

    const song = await this.songRepo.findById(input.songId);
    if (!song) {
      throw new Error(`Song not found: ${input.songId}`);
    }

    const storageKey = buildHumanStorageKey({
      presentationFolder: input.presentationFolder,
      presentationName: input.presentationName,
      songFolder: input.songFolder,
      songTitle: song.title,
      label: input.label,
      fileName: input.fileName,
    });
    await this.storage.put(storageKey, input.file);

    const newFile: SongFile = {
      id: crypto.randomUUID(),
      songId: input.songId,
      type: input.type,
      label: input.label,
      fileName: input.fileName,
      storageKey,
      mimeType: input.file.type || (input.type === "pdf" ? "application/pdf" : "audio/mpeg"),
      sizeBytes: input.file.size,
      active: true,
      uploadedAt: new Date().toISOString(),
    };

    const updatedFiles = song.files.map((f) =>
      f.type === input.type &&
      f.label === input.label &&
      f.fileName === input.fileName
        ? { ...f, active: false }
        : f
    );
    updatedFiles.push(newFile);

    await this.songRepo.save({
      ...song,
      files: updatedFiles,
      updatedAt: new Date().toISOString(),
    });

    return newFile;
  }
}
