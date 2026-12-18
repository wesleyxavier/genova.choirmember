// @vitest-environment node
import { MongoClient, type Db } from "mongodb";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PurgeSongUseCase } from "@/server/application/use-cases/files/purge-song.usecase";
import { MongoSongRepository } from "@/server/infrastructure/db/mongodb-song.repository";
import type { Song } from "@/shared/domain/entities/choir";
import type { NewSongFile } from "@/server/domain/interfaces/song-file-repository.interface";
import { GridFsFileStore } from "./gridfs-file.store";

// Integration tests against the docker-compose MongoDB, on a dedicated database.
const DB_NAME = process.env.MONGODB_TEST_DB_NAME || "choirmember_test_fix_upload";
const URI = process.env.MONGODB_TEST_URI || "mongodb://127.0.0.1:27017";

if (DB_NAME === "choirmember") {
  throw new Error("Refusing to run integration tests against the app database");
}

const client = new MongoClient(URI, { serverSelectionTimeoutMS: 2000 });
const available = await client
  .connect()
  .then(() => true)
  .catch(() => false);
if (!available) {
  console.warn(`[integration] MongoDB unavailable at ${URI}: GridFS tests skipped`);
}

describe.skipIf(!available)("GridFS integration", () => {
  let db: Db;
  let store: GridFsFileStore;
  let songs: MongoSongRepository;

  function newFile(id: string, type: "pdf" | "audio", label: string, key = id): NewSongFile {
    return {
      id,
      songId: "song-1",
      type,
      label: label as NewSongFile["label"],
      fileName: `${id}.bin`,
      storageKey: key,
      mimeType: "audio/ogg",
      sizeBytes: 3,
      active: true,
      uploadedAt: new Date().toISOString(),
    };
  }

  beforeAll(() => {
    db = client.db(DB_NAME);
    store = new GridFsFileStore(async () => db);
    songs = new MongoSongRepository(async () => db.collection<Song>("songs"));
  });

  beforeEach(async () => {
    await db.dropDatabase();
    await db.collection("songs").insertOne({
      id: "song-1",
      choirId: "default",
      presentationId: "",
      title: "Hino X",
      note: null,
      published: true,
      files: [],
      createdAt: "",
      updatedAt: "",
    });
  });

  afterAll(async () => {
    await db?.dropDatabase();
    await client.close();
  });

  it("puts and gets identical bytes, with file name and content type", async () => {
    const content = new Uint8Array(600 * 1024).map((_, i) => i % 251);
    const { key, size } = await store.put({
      content,
      fileName: "score.pdf",
      mimeType: "application/pdf",
    });

    expect(size).toBe(content.byteLength);
    const stored = await store.get(key);
    expect(stored?.fileName).toBe("score.pdf");
    expect(stored?.mimeType).toBe("application/pdf");
    expect(Buffer.from(stored!.content).equals(Buffer.from(content))).toBe(true);
  });

  it("deletes a file and accepts a repeated delete", async () => {
    const { key } = await store.put({
      content: new Uint8Array([1, 2, 3]),
      fileName: "a.pdf",
      mimeType: "application/pdf",
    });

    await store.delete(key);
    expect(await store.get(key)).toBeNull();
    await expect(store.delete(key)).resolves.toBeUndefined();
    expect(await db.collection("fs.files").countDocuments()).toBe(0);
    expect(await db.collection("fs.chunks").countDocuments()).toBe(0);
  });

  it("streams the whole file and inclusive ranges, also across chunk boundaries", async () => {
    const content = new Uint8Array(600 * 1024).map((_, i) => i % 251);
    const { key } = await store.put({ content, fileName: "tenor.wav", mimeType: "audio/wav" });
    const file = await store.open(key);
    expect(file).toMatchObject({ fileName: "tenor.wav", mimeType: "audio/wav", size: content.byteLength });

    const read = async (range?: { start: number; end: number }) =>
      Buffer.from(await new Response(file!.stream(range) as BodyInit).arrayBuffer());
    expect((await read()).equals(Buffer.from(content))).toBe(true);
    for (const [start, end] of [[0, 0], [100, 199], [261_000, 262_000], [content.length - 1, content.length - 1]]) {
      expect((await read({ start, end })).equals(Buffer.from(content.subarray(start, end + 1)))).toBe(true);
    }
    expect(await store.open("local/old.pdf")).toBeNull();
  });

  it("finds a song only by the key of an active file", async () => {
    await songs.attachFile("song-1", newFile("f-t1", "audio", "Tenor", "old-key"), "slot");
    await songs.attachFile("song-1", newFile("f-t2", "audio", "Tenor", "new-key"), "slot");
    expect((await songs.findByActiveFileKey("new-key"))?.id).toBe("song-1");
    expect(await songs.findByActiveFileKey("old-key")).toBeNull();
  });

  it("treats keys from other providers as absent", async () => {
    expect(await store.get("local/old.pdf")).toBeNull();
    await expect(store.delete("local/old.pdf")).resolves.toBeUndefined();
  });

  it("keeps both links when two voices are attached at the same time (D3)", async () => {
    await Promise.all([
      songs.attachFile("song-1", newFile("f-soprano", "audio", "Soprano"), "slot"),
      songs.attachFile("song-1", newFile("f-tenor", "audio", "Tenor"), "slot"),
    ]);

    const song = await songs.findById("song-1");
    expect(song?.files.map((f) => f.id).sort()).toEqual(["f-soprano", "f-tenor"]);
    expect(song?.files.every((f) => f.active)).toBe(true);
  });

  it("attaches once when the same file id arrives twice at the same time (D5)", async () => {
    const results = await Promise.all([
      songs.attachFile("song-1", newFile("f-same", "audio", "Tenor"), "slot"),
      songs.attachFile("song-1", newFile("f-same", "audio", "Tenor"), "slot"),
    ]);

    expect(results.filter((r) => r?.attached)).toHaveLength(1);
    expect((await songs.findById("song-1"))?.files).toHaveLength(1);
  });

  it("deactivates only the previous file of the same voice and increments its version (D4)", async () => {
    await songs.attachFile("song-1", newFile("f-s", "audio", "Soprano"), "slot");
    await songs.attachFile("song-1", newFile("f-t1", "audio", "Tenor"), "slot");
    const result = await songs.attachFile("song-1", newFile("f-t2", "audio", "Tenor"), "slot");

    expect(
      result?.song.files.map((f) => [f.id, f.active, f.version])
    ).toEqual([
      ["f-s", true, 1],
      ["f-t1", false, 1],
      ["f-t2", true, 2],
    ]);
  });

  it("same-name mode adds a PDF next to one with another name", async () => {
    await songs.attachFile("song-1", newFile("lyrics", "pdf", "PDF"), "same-name");
    const result = await songs.attachFile("song-1", newFile("sheet", "pdf", "PDF"), "same-name");
    expect(result?.song.files.filter((f) => f.active)).toHaveLength(2);
  });

  it("does not attach to a missing song or to a song in the trash", async () => {
    expect(await songs.attachFile("missing", newFile("x", "pdf", "PDF"), "slot")).toBeNull();
    await songs.softDelete("song-1");
    expect(await songs.attachFile("song-1", newFile("y", "pdf", "PDF"), "slot")).toBeNull();
  });

  it("a metadata update does not overwrite files attached meanwhile (D3)", async () => {
    const stale = (await songs.findById("song-1"))!;
    await songs.attachFile("song-1", newFile("f-late", "audio", "Tenor"), "slot");
    await songs.saveMetadata({ ...stale, title: "Hino X renomeado" });

    const song = await songs.findById("song-1");
    expect(song?.title).toBe("Hino X renomeado");
    expect(song?.files.map((f) => f.id)).toEqual(["f-late"]);
  });

  it("PurgeSong removes active and inactive files from fs.files and fs.chunks (UC-04)", async () => {
    const first = await store.put({ content: new Uint8Array([1]), fileName: "a", mimeType: "audio/ogg" });
    const second = await store.put({ content: new Uint8Array([2]), fileName: "b", mimeType: "audio/ogg" });
    await songs.attachFile("song-1", newFile("f1", "audio", "Tenor", first.key), "slot");
    await songs.attachFile("song-1", newFile("f2", "audio", "Tenor", second.key), "slot");
    expect(await db.collection("fs.files").countDocuments()).toBe(2);

    await new PurgeSongUseCase(store, songs).execute("song-1");

    expect(await db.collection("fs.files").countDocuments()).toBe(0);
    expect(await db.collection("fs.chunks").countDocuments()).toBe(0);
    expect(await songs.findById("song-1")).toBeNull();
  });
});
