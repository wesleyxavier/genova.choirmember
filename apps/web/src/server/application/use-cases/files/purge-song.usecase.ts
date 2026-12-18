import type { IFileStore } from "../../../domain/interfaces/file-store.interface";
import type { ISongFileRepository } from "../../../domain/interfaces/song-file-repository.interface";

export class PurgeSongUseCase {
  constructor(
    private readonly fileStore: IFileStore,
    private readonly songs: ISongFileRepository
  ) {}

  /** Deletes every file of the song (active and inactive), then the song itself. */
  async execute(songId: string): Promise<void> {
    const song = await this.songs.findById(songId);
    if (!song) return;

    const keys = new Set<string>();
    for (const file of song.files ?? []) {
      if (file.storageKey) keys.add(file.storageKey);
      if (file.original?.storageKey) keys.add(file.original.storageKey);
      if (file.opus?.storageKey) keys.add(file.opus.storageKey);
    }

    for (const key of keys) {
      await this.fileStore.delete(key);
    }
    await this.songs.deletePermanently(songId);
  }
}
