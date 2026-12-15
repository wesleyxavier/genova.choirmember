import { LoadHomeUseCase } from "@/application/use-cases/home/load-home.usecase";
import { DeleteSongPermanentlyUseCase } from "@/application/use-cases/manage/delete-song-permanently.usecase";
import { SavePresentationUseCase } from "@/application/use-cases/manage/save-presentation.usecase";
import { SaveSongUseCase } from "@/application/use-cases/manage/save-song.usecase";
import { UploadFileUseCase } from "@/application/use-cases/manage/upload-file.usecase";
import { ListRepertoireUseCase } from "@/application/use-cases/repertoire/list-repertoire.usecase";
import { IndexedDbChoirRepository } from "@/infrastructure/db/indexeddb-choir.repository";
import { IndexedDbPresentationRepository } from "@/infrastructure/db/indexeddb-presentation.repository";
import { IndexedDbSongRepository } from "@/infrastructure/db/indexeddb-song.repository";
import { IndexedDbFileStorage } from "@/infrastructure/storage/indexeddb-file.storage";

export const choirRepository = new IndexedDbChoirRepository();
export const presentationRepository = new IndexedDbPresentationRepository();
export const songRepository = new IndexedDbSongRepository();
export const fileStorage = new IndexedDbFileStorage();

export const loadHomeUseCase = new LoadHomeUseCase(
  choirRepository,
  presentationRepository,
  songRepository
);

export const listRepertoireUseCase = new ListRepertoireUseCase(
  choirRepository,
  presentationRepository,
  songRepository
);

export const savePresentationUseCase = new SavePresentationUseCase(presentationRepository);
export const saveSongUseCase = new SaveSongUseCase(songRepository);
export const uploadFileUseCase = new UploadFileUseCase(songRepository, fileStorage);
export const deleteSongPermanentlyUseCase = new DeleteSongPermanentlyUseCase(
  songRepository,
  fileStorage
);
