import { AttachSongFileUseCase } from "../application/use-cases/files/attach-song-file.usecase";
import { GetSongFileUseCase } from "../application/use-cases/files/get-song-file.usecase";
import { ListChoristerSongsUseCase } from "../application/use-cases/files/list-chorister-songs.usecase";
import { PurgeSongUseCase } from "../application/use-cases/files/purge-song.usecase";
import type { IFileStore } from "../domain/interfaces/file-store.interface";
import type { IStorageUsage } from "../domain/interfaces/storage-usage.interface";
import { MongoPresentationRepository } from "../infrastructure/db/mongodb-presentation.repository";
import { MongoSongRepository } from "../infrastructure/db/mongodb-song.repository";
import { GridFsFileStore } from "../infrastructure/storage/gridfs-file.store";

// The only place that chooses the IFileStore implementation.
const fileStore: IFileStore & IStorageUsage = new GridFsFileStore();
export const storageUsage: IStorageUsage = fileStore;
const songRepository = new MongoSongRepository();
const presentationRepository = new MongoPresentationRepository();
const listPresentations = (choirId: string) => presentationRepository.listByChoir(choirId);

export const attachSongFileUseCase = new AttachSongFileUseCase(fileStore, songRepository);
export const getSongFileUseCase = new GetSongFileUseCase(fileStore, {
  findSongByActiveFileKey: (key) => songRepository.findByActiveFileKey(key),
  listPresentations,
});
export const listChoristerSongsUseCase = new ListChoristerSongsUseCase(
  (choirId) => songRepository.listByChoirWithOptions(choirId, { onlyActive: true }),
  listPresentations
);
export const purgeSongUseCase = new PurgeSongUseCase(fileStore, songRepository);
