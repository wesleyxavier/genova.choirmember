import { CreateStorageFolderUseCase } from "../application/use-cases/storage/create-storage-folder.usecase";
import { DownloadStorageFileUseCase } from "../application/use-cases/storage/download-storage-file.usecase";
import { ListStorageFilesUseCase } from "../application/use-cases/storage/list-storage-files.usecase";
import { ListStorageProvidersUseCase } from "../application/use-cases/storage/list-storage-providers.usecase";
import { UploadStorageFileUseCase } from "../application/use-cases/storage/upload-storage-file.usecase";
import type { StorageProviderId } from "../domain/entities/storage-provider.entity";
import type { IStorageGateway } from "../domain/interfaces/storage-gateway.interface";
import { DropboxApiGateway } from "../infrastructure/storage/dropbox-api.gateway";
import { GoogleDriveApiGateway } from "../infrastructure/storage/google-drive-api.gateway";
import { LocalDiskStorageGateway } from "../infrastructure/storage/local-disk-storage.gateway";
import { DropboxUploadController } from "../presentation/controllers/storage/dropbox-upload.controller";
import { StorageCreateFolderController } from "../presentation/controllers/storage/storage-create-folder.controller";
import { StorageDownloadController } from "../presentation/controllers/storage/storage-download.controller";
import { StorageListController } from "../presentation/controllers/storage/storage-list.controller";
import { StorageProvidersController } from "../presentation/controllers/storage/storage-providers.controller";

const dropboxGateway = new DropboxApiGateway();
const googleDriveGateway = new GoogleDriveApiGateway();
const localDiskGateway = new LocalDiskStorageGateway();

export const storageGatewaysByProvider: Record<StorageProviderId, IStorageGateway> = {
  dropbox: dropboxGateway,
  "google-drive": googleDriveGateway,
  local: localDiskGateway,
};

export function getActiveStorageGateway(): IStorageGateway {
  const driver = process.env.STORAGE_DRIVER?.trim() as StorageProviderId | undefined;
  if (driver && storageGatewaysByProvider[driver]) {
    return storageGatewaysByProvider[driver];
  }
  if (googleDriveGateway.isConfigured()) return googleDriveGateway;
  if (dropboxGateway.isConfigured()) return dropboxGateway;
  return localDiskGateway;
}

const listProvidersUseCase = new ListStorageProvidersUseCase([
  dropboxGateway,
  googleDriveGateway,
  localDiskGateway,
]);

export const uploadUseCasesByProvider: Record<StorageProviderId, UploadStorageFileUseCase> = {
  dropbox: new UploadStorageFileUseCase(dropboxGateway),
  "google-drive": new UploadStorageFileUseCase(googleDriveGateway),
  local: new UploadStorageFileUseCase(localDiskGateway),
};

export const listUseCasesByProvider: Record<StorageProviderId, ListStorageFilesUseCase> = {
  dropbox: new ListStorageFilesUseCase(dropboxGateway),
  "google-drive": new ListStorageFilesUseCase(googleDriveGateway),
  local: new ListStorageFilesUseCase(localDiskGateway),
};

export const downloadUseCasesByProvider: Record<StorageProviderId, DownloadStorageFileUseCase> = {
  dropbox: new DownloadStorageFileUseCase(dropboxGateway),
  "google-drive": new DownloadStorageFileUseCase(googleDriveGateway),
  local: new DownloadStorageFileUseCase(localDiskGateway),
};

export const createFolderUseCasesByProvider: Record<
  StorageProviderId,
  CreateStorageFolderUseCase
> = {
  dropbox: new CreateStorageFolderUseCase(dropboxGateway),
  "google-drive": new CreateStorageFolderUseCase(googleDriveGateway),
  local: new CreateStorageFolderUseCase(localDiskGateway),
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
