const DB_NAME = "choirmember_db_v1";
const DB_VERSION = 2;

export const STORES = {
  CORAIS: "corais",
  APRESENTACOES: "apresentacoes",
  MUSICAS: "musicas",
  ARQUIVOS_BLOBS: "arquivos_blobs",
  MEMBROS: "membros",
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;

export function openChoirDb(): Promise<IDBDatabase> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.reject(new Error("IndexedDB indisponível fora do navegador."));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.CORAIS)) {
        db.createObjectStore(STORES.CORAIS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORES.APRESENTACOES)) {
        db.createObjectStore(STORES.APRESENTACOES, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORES.MUSICAS)) {
        db.createObjectStore(STORES.MUSICAS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORES.ARQUIVOS_BLOBS)) {
        db.createObjectStore(STORES.ARQUIVOS_BLOBS);
      }
      if (!db.objectStoreNames.contains(STORES.MEMBROS)) {
        db.createObjectStore(STORES.MEMBROS, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Falha ao abrir IndexedDB"));
  });

  return dbPromise;
}

export async function idbGetAll<T>(storeName: string): Promise<T[]> {
  const db = await openChoirDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

export async function idbGet<T>(storeName: string, key: IDBValidKey): Promise<T | undefined> {
  const db = await openChoirDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

export async function idbPut<T>(storeName: string, value: T, key?: IDBValidKey): Promise<void> {
  const db = await openChoirDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    const req = key !== undefined ? store.put(value, key) : store.put(value);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function idbDelete(storeName: string, key: IDBValidKey): Promise<void> {
  const db = await openChoirDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const req = tx.objectStore(storeName).delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}
