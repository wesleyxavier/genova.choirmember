import type { IFileStorage } from "@/shared/domain/interfaces/ifile.storage";
import type { ISongRepository } from "@/shared/domain/interfaces/isong.repository";

export class DeleteSongPermanentlyUseCase {
  constructor(
    private readonly songRepo: ISongRepository,
    private readonly storage: IFileStorage
  ) {}

  async execute(songId: string): Promise<void> {
    const song = await this.songRepo.findById(songId);
    if (song) {
      await Promise.all(song.files.map((f) => this.storage.delete(f.storageKey)));
    }
    await this.songRepo.deletePermanently(songId);
  }
}
