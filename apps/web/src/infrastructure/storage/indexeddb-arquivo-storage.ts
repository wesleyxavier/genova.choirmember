import type { IArquivoStorage } from "@/domain/interfaces/iarquivo-storage";
import { idbDelete, idbGet, idbPut, STORES } from "../db/indexeddb-client";

export class IndexedDbArquivoStorage implements IArquivoStorage {
  async save(key: string, blob: Blob): Promise<void> {
    await idbPut(STORES.ARQUIVOS_BLOBS, blob, key);
  }

  async read(key: string): Promise<Blob | null> {
    const res = await idbGet<Blob>(STORES.ARQUIVOS_BLOBS, key);
    return res ?? null;
  }

  async delete(key: string): Promise<void> {
    await idbDelete(STORES.ARQUIVOS_BLOBS, key);
  }
}
