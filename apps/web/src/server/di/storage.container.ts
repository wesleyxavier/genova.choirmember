import { DownloadStorageFileUseCase } from "../application/use-cases/storage/download-storage-file.usecase";
import { ListStorageFilesUseCase } from "../application/use-cases/storage/list-storage-files.usecase";
import { ListStorageProvidersUseCase } from "../application/use-cases/storage/list-storage-providers.usecase";
import { UploadStorageFileUseCase } from "../application/use-cases/storage/upload-storage-file.usecase";
import { DropboxApiGateway } from "../infrastructure/storage/dropbox-api.gateway";
import { DropboxUploadController } from "../presentation/controllers/storage/dropbox-upload.controller";
import { StorageDownloadController } from "../presentation/controllers/storage/storage-download.controller";
import { StorageListController } from "../presentation/controllers/storage/storage-list.controller";
import { StorageProvidersController } from "../presentation/controllers/storage/storage-providers.controller";

const dropboxGateway = new DropboxApiGateway();

const listProvidersUseCase = new ListStorageProvidersUseCase([dropboxGateway]);
const uploadFileUseCase = new UploadStorageFileUseCase(dropboxGateway);
const listFilesUseCase = new ListStorageFilesUseCase(dropboxGateway);
const downloadFileUseCase = new DownloadStorageFileUseCase(dropboxGateway);

export const storageProvidersController = new StorageProvidersController(listProvidersUseCase);
export const dropboxUploadController = new DropboxUploadController(uploadFileUseCase);
export const storageListController = new StorageListController(listFilesUseCase);
export const storageDownloadController = new StorageDownloadController(downloadFileUseCase);
