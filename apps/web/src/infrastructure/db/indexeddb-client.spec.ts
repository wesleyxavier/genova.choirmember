import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { STORES, idbGet, openChoirDb } from "./indexeddb-client";
import { resetChoirDb } from "./test-db";

function openV1WithData(): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("choirmember_db_v1", 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore("corais", { keyPath: "id" });
      db.createObjectStore("apresentacoes", { keyPath: "id" });
      db.createObjectStore("musicas", { keyPath: "id" }).put({ id: "s1", title: "Old song" });
      db.createObjectStore("arquivos_blobs").put(new Uint8Array([1, 2, 3]), "file-1");
    };
    req.onsuccess = () => {
      req.result.close();
      resolve();
    };
    req.onerror = () => reject(req.error);
  });
}

afterEach(async () => {
  await resetChoirDb();
});

describe("openChoirDb", () => {
  it("creates every store in a new database", async () => {
    const db = await openChoirDb();
    expect(db.version).toBe(2);
    for (const name of Object.values(STORES)) {
      expect(db.objectStoreNames.contains(name)).toBe(true);
    }
  });

  it("upgrades a v1 database to v2 and keeps the old data", async () => {
    await openV1WithData();

    const db = await openChoirDb();
    expect(db.version).toBe(2);
    expect(db.objectStoreNames.contains(STORES.SNAPSHOTS)).toBe(true);

    expect(await idbGet<{ title: string }>(STORES.MUSICAS, "s1")).toEqual({ id: "s1", title: "Old song" });
    const blob = await idbGet<Uint8Array>(STORES.ARQUIVOS_BLOBS, "file-1");
    expect(Array.from(blob ?? [])).toEqual([1, 2, 3]);
  });

  it("closes the connection when another tab asks for an upgrade", async () => {
    const db = await openChoirDb();
    // Another tab opens a newer version: this connection must close so the upgrade is not blocked.
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("choirmember_db_v1", 3);
      req.onsuccess = () => {
        req.result.close();
        resolve();
      };
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error("upgrade was blocked: the old connection stayed open"));
    });
    // The old connection is closed: a new transaction on it throws.
    expect(() => db.transaction(STORES.SNAPSHOTS)).toThrow();
  });
});
