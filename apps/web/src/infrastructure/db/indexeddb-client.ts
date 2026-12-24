const DB_NAME = "choirmember_db_v1";
const DB_VERSION = 2;

export const STORES = {
  CORAIS: "corais",
  APRESENTACOES: "apresentacoes",
  MUSICAS: "musicas",
  ARQUIVOS_BLOBS: "arquivos_blobs",
  SNAPSHOTS: "snapshots",
} as const;

/** The database upgrade waits for another tab to close its connection. */
export class IdbBlockedError extends Error {
  constructor() {
    super("IndexedDB upgrade is blocked by another tab");
    this.name = "IdbBlockedError";
  }
}

let dbPromise: Promise<IDBDatabase> | null = null;

/** Closes the shared connection. The next call to `openChoirDb` opens a new one. */
export async function closeChoirDb(): Promise<void> {
  const pending = dbPromise;
  dbPromise = null;
  if (!pending) return;
  try {
    (await pending).close();
  } catch {
    // The connection never opened: nothing to close.
  }
}

export function openChoirDb(): Promise<IDBDatabase> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.reject(new Error("IndexedDB indisponível fora do navegador."));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    let blocked = false;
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
      if (!db.objectStoreNames.contains(STORES.SNAPSHOTS)) {
        db.createObjectStore(STORES.SNAPSHOTS, { keyPath: "key" });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      if (blocked) {
        // The promise already rejected: release this late connection.
        db.close();
        return;
      }
      // Another tab upgrades the database: close this connection so the upgrade can run.
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error("Falha ao abrir IndexedDB"));
    };
    req.onblocked = () => {
      blocked = true;
      dbPromise = null;
      reject(new IdbBlockedError());
    };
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

export async function idbClear(storeName: string): Promise<void> {
  const db = await openChoirDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const req = tx.objectStore(storeName).clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}
