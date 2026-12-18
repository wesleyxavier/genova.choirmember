import type { Presentation, Song } from "@/shared/domain/entities/choir";
import {
  SongFileAccessDeniedError,
  StoredFileNotFoundError,
} from "../../../domain/errors/song-file.errors";
import type {
  IFileStore,
  OpenedFile,
} from "../../../domain/interfaces/file-store.interface";
import { isSongReadableByChoristers } from "../../../domain/services/chorister-access.service";

export type FileAudience = "conductor" | "chorister";

export interface SongFileAccessSources {
  /** The song that references the key in an active (not replaced) file, if any. */
  findSongByActiveFileKey(key: string): Promise<Song | null>;
  listPresentations(choirId: string): Promise<Presentation[]>;
}

export class GetSongFileUseCase {
  constructor(
    private readonly fileStore: IFileStore,
    private readonly access: SongFileAccessSources
  ) {}

  async execute(key: string, audience: FileAudience): Promise<OpenedFile> {
    if (audience === "chorister") await this.assertChoristerAccess(key);
    const file = await this.fileStore.open(key);
    if (!file) throw new StoredFileNotFoundError();
    return file;
  }

  private async assertChoristerAccess(key: string): Promise<void> {
    const song = await this.access.findSongByActiveFileKey(key);
    if (
      !song ||
      !isSongReadableByChoristers(song, await this.access.listPresentations(song.choirId))
    ) {
      throw new SongFileAccessDeniedError();
    }
  }
}
