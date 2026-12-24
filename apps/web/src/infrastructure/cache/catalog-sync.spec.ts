import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Song } from "@/domain/entities/choir";
import { getSnapshot, replaceSnapshot } from "@/infrastructure/db/snapshot-store";
import { resetChoirDb } from "@/infrastructure/db/test-db";
import { choirFixture, presentationFixture, songFixture } from "@/test-support/swr-fixtures";
import { publishCatalogChange, subscribeCatalogChanges } from "./catalog-sync";

const SAVED_AT = 12345;
const A = songFixture({ id: "A", title: "Aleluia" });
const TRASHED = songFixture({ id: "T", deleteAt: "2027-01-20T00:00:00Z" });

afterEach(async () => {
  await resetChoirDb();
});

async function seed() {
  await replaceSnapshot("conductor:songs:", [A], SAVED_AT);
  await replaceSnapshot("conductor:songs:trashOnly=true", [TRASHED], SAVED_AT);
  await replaceSnapshot("conductor:songs:includeTrash=true", [A, TRASHED], SAVED_AT);
  await replaceSnapshot("chorister:songs:", [A], SAVED_AT);
  await replaceSnapshot("conductor:songs:audience=chorister", [A], SAVED_AT);
  await replaceSnapshot("conductor:presentations:", [presentationFixture()], SAVED_AT);
  await replaceSnapshot("conductor:choir:", choirFixture(), SAVED_AT);
}

describe("publishCatalogChange", () => {
  it("patches every conductor songs snapshot, keeps savedAt and sends no request", async () => {
    await seed();
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    await publishCatalogChange({ kind: "song-patch", id: "A", patch: { title: "Novo" } });

    const plain = await getSnapshot<Song[]>("conductor:songs:");
    expect(plain?.data[0].title).toBe("Novo");
    expect(plain?.savedAt).toBe(SAVED_AT);
    expect((await getSnapshot<Song[]>("conductor:songs:includeTrash=true"))?.data[0].title).toBe("Novo");
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("leaves the chorister view and the chorister audience alone", async () => {
    await seed();
    await publishCatalogChange({ kind: "song-patch", id: "A", patch: { title: "Novo" } });
    expect((await getSnapshot<Song[]>("chorister:songs:"))?.data[0].title).toBe("Aleluia");
    expect((await getSnapshot<Song[]>("conductor:songs:audience=chorister"))?.data[0].title).toBe("Aleluia");
  });

  it("does not touch other resources", async () => {
    await seed();
    await publishCatalogChange({ kind: "song-patch", id: "A", patch: { title: "Novo" } });
    expect((await getSnapshot<unknown[]>("conductor:presentations:"))?.data).toHaveLength(1);
  });

  it("moves a trashed song between the lists", async () => {
    await seed();
    await publishCatalogChange({ kind: "song-upsert", song: { ...A, deleteAt: "2027-01-20T00:00:00Z" } });
    expect((await getSnapshot<Song[]>("conductor:songs:"))?.data).toEqual([]);
    expect((await getSnapshot<Song[]>("conductor:songs:trashOnly=true"))?.data.map((s) => s.id).sort()).toEqual(["A", "T"]);
  });

  it("restores a song using the trashed song of the snapshots", async () => {
    await seed();
    await publishCatalogChange({ kind: "song-restore", id: "T" });
    expect((await getSnapshot<Song[]>("conductor:songs:"))?.data.map((s) => s.id).sort()).toEqual(["A", "T"]);
    expect((await getSnapshot<Song[]>("conductor:songs:trashOnly=true"))?.data).toEqual([]);
  });

  it("removes purged songs from every list", async () => {
    await seed();
    await publishCatalogChange({ kind: "songs-remove", ids: ["T"] });
    expect((await getSnapshot<Song[]>("conductor:songs:includeTrash=true"))?.data.map((s) => s.id)).toEqual(["A"]);
    expect((await getSnapshot<Song[]>("conductor:songs:trashOnly=true"))?.data).toEqual([]);
  });

  it("patches the choir snapshot", async () => {
    await seed();
    await publishCatalogChange({ kind: "choir-patch", patch: { name: "Novo" } });
    expect((await getSnapshot<{ name: string }>("conductor:choir:"))?.data.name).toBe("Novo");
  });

  it("does not create a snapshot that does not exist", async () => {
    await publishCatalogChange({ kind: "song-patch", id: "A", patch: { title: "Novo" } });
    expect(await getSnapshot("conductor:songs:")).toBeUndefined();
  });

  it("notifies the mounted screens with the resolved change", async () => {
    await seed();
    const listener = vi.fn();
    const unsubscribe = subscribeCatalogChanges(listener);
    await publishCatalogChange({ kind: "song-restore", id: "T" });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0][0]).toMatchObject({ kind: "song-upsert", song: { id: "T" } });
    unsubscribe();
    await publishCatalogChange({ kind: "songs-remove", ids: ["A"] });
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
