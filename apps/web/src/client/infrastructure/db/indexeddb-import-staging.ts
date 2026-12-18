import type { IImportStaging } from "@/shared/domain/interfaces/iimport-staging";

const DB_NAME = "choirmember_import_staging";
const STORE_NAME = "files";

interface StagedFile {
  content: ArrayBuffer;
  mimeType: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, mode);
      const request = operation(tx.objectStore(STORE_NAME));
      tx.oncomplete = () => resolve(request.result as T);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

const keyOf = (jobId: string, trackId: string) => `${jobId}/${trackId}`;

export class IndexedDbImportStaging implements IImportStaging {
  async put(jobId: string, files: Map<string, Blob>): Promise<void> {
    for (const [trackId, blob] of files) {
      const record: StagedFile = { content: await blob.arrayBuffer(), mimeType: blob.type };
      await withStore("readwrite", (store) => store.put(record, keyOf(jobId, trackId)));
    }
  }

  async get(jobId: string, trackId: string): Promise<Blob | null> {
    const record = await withStore<StagedFile | undefined>("readonly", (store) =>
      store.get(keyOf(jobId, trackId))
    );
    return record ? new Blob([record.content], { type: record.mimeType }) : null;
  }

  async delete(jobId: string, trackId: string): Promise<void> {
    await withStore("readwrite", (store) => store.delete(keyOf(jobId, trackId)));
  }
}
