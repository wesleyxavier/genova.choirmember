import { LoadHomeUseCase } from "@/application/use-cases/home/load-home.usecase";
import { DeleteSongPermanentlyUseCase } from "@/application/use-cases/manage/delete-song-permanently.usecase";
import { ImportFolderUseCase } from "@/application/use-cases/manage/import-folder.usecase";
import { LinkSongsToPresentationUseCase } from "@/application/use-cases/manage/link-songs-to-presentation.usecase";
import { SavePresentationUseCase } from "@/application/use-cases/manage/save-presentation.usecase";
import { SaveSongUseCase } from "@/application/use-cases/manage/save-song.usecase";
import { UploadFileUseCase } from "@/application/use-cases/manage/upload-file.usecase";
import { ListRepertoireUseCase } from "@/application/use-cases/repertoire/list-repertoire.usecase";
import { SyncRepertoireFromStorageUseCase } from "@/application/use-cases/repertoire/sync-repertoire-from-storage.usecase";
import { IndexedDbChoirRepository } from "@/infrastructure/db/indexeddb-choir.repository";
import { IndexedDbPresentationRepository } from "@/infrastructure/db/indexeddb-presentation.repository";
import { IndexedDbSongRepository } from "@/infrastructure/db/indexeddb-song.repository";
import { CompositeFileStorage } from "@/infrastructure/storage/composite-file.storage";
import { DropboxFileStorage } from "@/infrastructure/storage/dropbox-file.storage";
import { GoogleDriveFileStorage } from "@/infrastructure/storage/google-drive-file.storage";

export const choirRepository = new IndexedDbChoirRepository();
export const presentationRepository = new IndexedDbPresentationRepository();
export const songRepository = new IndexedDbSongRepository();
export const dropboxFileStorage = new DropboxFileStorage();
export const googleDriveFileStorage = new GoogleDriveFileStorage();
export const fileStorage = new CompositeFileStorage(
  {
    dropbox: dropboxFileStorage,
    "google-drive": googleDriveFileStorage,
  },
  "dropbox"
);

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

export const syncRepertoireFromStorageUseCase = new SyncRepertoireFromStorageUseCase(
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
export const importFolderUseCase = new ImportFolderUseCase(
  choirRepository,
  presentationRepository,
  songRepository,
  fileStorage
);
export const linkSongsToPresentationUseCase = new LinkSongsToPresentationUseCase(
  presentationRepository,
  songRepository
);
