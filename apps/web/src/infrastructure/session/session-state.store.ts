/**
 * State the session worker keeps between page loads: when the session was last validated
 * and whether the app must log out when the network comes back (`pendingLogout`).
 */
export interface SessionStateStore {
  getLastSuccessfulValidationAt(): Promise<number | null>;
  setLastSuccessfulValidationAt(timestamp: number): Promise<void>;
  isPendingLogout(): Promise<boolean>;
  setPendingLogout(pending: boolean): Promise<void>;
}

const DB_NAME = "choirmember_session_v1";
const STORE_NAME = "state";
const LAST_VALIDATION_KEY = "lastSuccessfulValidationAt";
const PENDING_LOGOUT_KEY = "pendingLogout";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available."));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open IndexedDB."));
  });
}

async function readValue<T>(key: string): Promise<T | null> {
  const db = await openDb();
  try {
    return await new Promise<T | null>((resolve, reject) => {
      const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(key);
      request.onsuccess = () => resolve((request.result as T | undefined) ?? null);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

async function writeValue(key: string, value: unknown): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/** IndexedDB store. It works in the page and in a Web Worker. */
export class IndexedDbSessionStateStore implements SessionStateStore {
  async getLastSuccessfulValidationAt(): Promise<number | null> {
    const value = await readValue<number>(LAST_VALIDATION_KEY);
    return typeof value === "number" ? value : null;
  }

  setLastSuccessfulValidationAt(timestamp: number): Promise<void> {
    return writeValue(LAST_VALIDATION_KEY, timestamp);
  }

  async isPendingLogout(): Promise<boolean> {
    return (await readValue<boolean>(PENDING_LOGOUT_KEY)) === true;
  }

  setPendingLogout(pending: boolean): Promise<void> {
    return writeValue(PENDING_LOGOUT_KEY, pending);
  }
}

/** In-memory store for tests and for environments without IndexedDB. */
export class InMemorySessionStateStore implements SessionStateStore {
  private lastValidationAt: number | null = null;
  private pendingLogout = false;

  async getLastSuccessfulValidationAt(): Promise<number | null> {
    return this.lastValidationAt;
  }

  async setLastSuccessfulValidationAt(timestamp: number): Promise<void> {
    this.lastValidationAt = timestamp;
  }

  async isPendingLogout(): Promise<boolean> {
    return this.pendingLogout;
  }

  async setPendingLogout(pending: boolean): Promise<void> {
    this.pendingLogout = pending;
  }
}
