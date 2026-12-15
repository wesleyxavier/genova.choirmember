export interface IFileStorage {
  put(storageKey: string, blob: Blob): Promise<void>;
  get(storageKey: string): Promise<Blob | null>;
  delete(storageKey: string): Promise<void>;
}
