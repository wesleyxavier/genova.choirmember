import { CreateStorageFolderUseCase } from "../application/use-cases/storage/create-storage-folder.usecase";
import { DownloadStorageFileUseCase } from "../application/use-cases/storage/download-storage-file.usecase";
import { ListStorageFilesUseCase } from "../application/use-cases/storage/list-storage-files.usecase";
import { ListStorageProvidersUseCase } from "../application/use-cases/storage/list-storage-providers.usecase";
import { UploadStorageFileUseCase } from "../application/use-cases/storage/upload-storage-file.usecase";
import type { StorageProviderId } from "../domain/entities/storage-provider.entity";
import { DropboxApiGateway } from "../infrastructure/storage/dropbox-api.gateway";
import { GoogleDriveApiGateway } from "../infrastructure/storage/google-drive-api.gateway";
import { DropboxUploadController } from "../presentation/controllers/storage/dropbox-upload.controller";
import { StorageCreateFolderController } from "../presentation/controllers/storage/storage-create-folder.controller";
import { StorageDownloadController } from "../presentation/controllers/storage/storage-download.controller";
import { StorageListController } from "../presentation/controllers/storage/storage-list.controller";
import { StorageProvidersController } from "../presentation/controllers/storage/storage-providers.controller";

const dropboxGateway = new DropboxApiGateway();
const googleDriveGateway = new GoogleDriveApiGateway();

const listProvidersUseCase = new ListStorageProvidersUseCase([
  dropboxGateway,
  googleDriveGateway,
]);

export const uploadUseCasesByProvider: Record<StorageProviderId, UploadStorageFileUseCase> = {
  dropbox: new UploadStorageFileUseCase(dropboxGateway),
  "google-drive": new UploadStorageFileUseCase(googleDriveGateway),
};

export const listUseCasesByProvider: Record<StorageProviderId, ListStorageFilesUseCase> = {
  dropbox: new ListStorageFilesUseCase(dropboxGateway),
  "google-drive": new ListStorageFilesUseCase(googleDriveGateway),
};

export const downloadUseCasesByProvider: Record<StorageProviderId, DownloadStorageFileUseCase> = {
  dropbox: new DownloadStorageFileUseCase(dropboxGateway),
  "google-drive": new DownloadStorageFileUseCase(googleDriveGateway),
};

export const createFolderUseCasesByProvider: Record<
  StorageProviderId,
  CreateStorageFolderUseCase
> = {
  dropbox: new CreateStorageFolderUseCase(dropboxGateway),
  "google-drive": new CreateStorageFolderUseCase(googleDriveGateway),
};

export const storageProvidersController = new StorageProvidersController(listProvidersUseCase);
export const dropboxUploadController = new DropboxUploadController(
  uploadUseCasesByProvider.dropbox
);
export const googleDriveUploadController = new DropboxUploadController(
  uploadUseCasesByProvider["google-drive"]
);
export const storageListController = new StorageListController(listUseCasesByProvider);
export const storageDownloadController = new StorageDownloadController(downloadUseCasesByProvider);
export const createFolderController = new StorageCreateFolderController(
  createFolderUseCasesByProvider
);
