import type { IFileStorage } from "@/shared/domain/interfaces/ifile.storage";
import { idbDelete, idbGet, idbPut, STORES } from "../db/indexeddb-client";

export class IndexedDbFileStorage implements IFileStorage {
  async put(storageKey: string, blob: Blob): Promise<void> {
    await idbPut(STORES.ARQUIVOS_BLOBS, blob, storageKey);
  }

  async get(storageKey: string): Promise<Blob | null> {
    return (await idbGet<Blob>(STORES.ARQUIVOS_BLOBS, storageKey)) ?? null;
  }

  async delete(storageKey: string): Promise<void> {
    await idbDelete(STORES.ARQUIVOS_BLOBS, storageKey);
  }
}
