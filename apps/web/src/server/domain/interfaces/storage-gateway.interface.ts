import type {
  StorageFileEntry,
  StorageProvider,
  UploadStorageFileInput,
  UploadStorageFileResult,
} from "../entities/storage-provider.entity";

export interface IStorageGateway {
  readonly providerId: StorageProvider["id"];
  readonly providerName: string;
  isConfigured(): boolean;
  upload(input: UploadStorageFileInput): Promise<UploadStorageFileResult>;
  list(path: string): Promise<StorageFileEntry[]>;
  download(path: string): Promise<Uint8Array>;
  createFolder?(path: string): Promise<{ path: string }>;
  delete?(path: string): Promise<void>;
}
