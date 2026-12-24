import { closeChoirDb } from "./indexeddb-client";

/** Test helper: closes the shared connection and deletes the database. */
export async function resetChoirDb(): Promise<void> {
  await closeChoirDb();
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase("choirmember_db_v1");
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    req.onblocked = () => resolve();
  });
}
