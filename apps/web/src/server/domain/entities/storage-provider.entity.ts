export type StorageProviderId = "dropbox" | "google-drive" | "local";

export interface StorageProvider {
  id: StorageProviderId;
  name: string;
  configured: boolean;
}

export interface StorageFileEntry {
  name: string;
  path: string;
  size: number;
  isFolder: boolean;
}

export interface UploadStorageFileInput {
  path: string;
  content: Uint8Array;
}

export interface UploadStorageFileResult {
  path: string;
  size: number;
}
