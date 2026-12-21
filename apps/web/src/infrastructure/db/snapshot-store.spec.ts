import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { STORES, openChoirDb } from "./indexeddb-client";
import {
  buildSnapshotKey,
  clearAllSnapshots,
  getSnapshot,
  invalidateSnapshot,
  replaceSnapshot,
  touchSnapshot,
} from "./snapshot-store";
import { resetChoirDb } from "./test-db";

afterEach(async () => {
  await resetChoirDb();
});

describe("buildSnapshotKey", () => {
  it("includes the view and sorts the params", () => {
    expect(buildSnapshotKey("conductor", "songs", { trashOnly: true, audience: "x" })).toBe(
      "conductor:songs:audience=x&trashOnly=true"
    );
    expect(buildSnapshotKey("conductor", "songs", { audience: "x", trashOnly: true })).toBe(
      "conductor:songs:audience=x&trashOnly=true"
    );
  });

  it("skips undefined params and leaves an empty query", () => {
    expect(buildSnapshotKey("chorister", "songs")).toBe("chorister:songs:");
    expect(buildSnapshotKey("chorister", "songs", { includeTrash: undefined })).toBe("chorister:songs:");
  });

  it("separates the conductor view from the chorister view", () => {
    expect(buildSnapshotKey("conductor", "songs")).not.toBe(buildSnapshotKey("chorister", "songs"));
  });
});

describe("snapshot store", () => {
  it("returns undefined for a missing snapshot", async () => {
    expect(await getSnapshot("missing")).toBeUndefined();
  });

  it("replaces the whole snapshot and stamps savedAt", async () => {
    await replaceSnapshot("k", [{ id: "A" }, { id: "B" }], 1000);
    await replaceSnapshot("k", [{ id: "A" }], 2000);
    expect(await getSnapshot("k")).toEqual({ key: "k", data: [{ id: "A" }], savedAt: 2000 });
  });

  it("keeps independent snapshots per key", async () => {
    await replaceSnapshot("a", [1], 1);
    await replaceSnapshot("b", [2], 2);
    expect((await getSnapshot<number[]>("a"))?.data).toEqual([1]);
    expect((await getSnapshot<number[]>("b"))?.data).toEqual([2]);
  });

  it("keeps the old snapshot when the write fails midway", async () => {
    await replaceSnapshot("k", ["old"], 1000);
    const db = await openChoirDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORES.SNAPSHOTS, "readwrite");
      tx.objectStore(STORES.SNAPSHOTS).put({ key: "k", data: ["new"], savedAt: 2000 });
      tx.onabort = () => resolve();
      tx.abort();
    });
    expect(await getSnapshot("k")).toEqual({ key: "k", data: ["old"], savedAt: 1000 });
  });

  it("touch renews only the timestamp", async () => {
    await replaceSnapshot("k", ["x"], 1000);
    await touchSnapshot("k", 5000);
    expect(await getSnapshot("k")).toEqual({ key: "k", data: ["x"], savedAt: 5000 });
  });

  it("touch does not create a missing snapshot", async () => {
    await touchSnapshot("missing", 5000);
    expect(await getSnapshot("missing")).toBeUndefined();
  });

  it("invalidate zeroes the timestamp and keeps the data", async () => {
    await replaceSnapshot("k", ["x"], 1000);
    await invalidateSnapshot("k");
    expect(await getSnapshot("k")).toEqual({ key: "k", data: ["x"], savedAt: 0 });
  });

  it("clearAllSnapshots removes every snapshot", async () => {
    await replaceSnapshot("a", [1], 1);
    await replaceSnapshot("b", [2], 2);
    await clearAllSnapshots();
    expect(await getSnapshot("a")).toBeUndefined();
    expect(await getSnapshot("b")).toBeUndefined();
  });
});
