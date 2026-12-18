/**
 * Real end-to-end proof that files land in MongoDB: real UI, real BFF, real GridFS.
 * No mocks and no route stubs. Each test removes what it inserted, also on failure.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import type { Db, MongoClient, ObjectId } from "mongodb";
import {
  SCREENSHOT_DIR,
  connectTestDb,
  createSongViaUi,
  loginAsConductor,
  resetTestDb,
  warmUpRoutes,
} from "./support/app";

interface StoredSongFile {
  label: string;
  type: string;
  fileName: string;
  storageKey: string;
  sizeBytes: number;
  active: boolean;
}

let client: MongoClient;
let db: Db;

test.beforeAll(async ({}, info) => {
  test.setTimeout(240_000);
  ({ client, db } = await connectTestDb());
  await warmUpRoutes(info.project.use.baseURL!);
});

test.afterAll(async () => {
  await client?.close();
});

// What the running test inserts. Cleanup lives in afterEach, not in a finally block:
// Playwright runs afterEach also when the test times out.
let inserted: {
  titles: string[];
  before: Awaited<ReturnType<typeof counts>>;
  tempDir?: string;
} | null = null;

test.beforeEach(async () => {
  await resetTestDb(db);
});

test.afterEach(async ({}, info) => {
  if (!inserted) return;
  const { titles, before, tempDir } = inserted;
  inserted = null;
  if (tempDir) fs.rmSync(tempDir, { recursive: true, force: true });
  const remaining = await removeInsertedData(titles);
  log(info, "created-remaining-after-cleanup", remaining);
  expect(remaining).toEqual({ songs: 0, "fs.files": 0, "fs.chunks": 0 });
  const after = await counts();
  log(info, "after", after);
  expect(after).toEqual(before);
});

async function counts() {
  return {
    songs: await db.collection("songs").countDocuments(),
    presentations: await db.collection("presentations").countDocuments(),
    "fs.files": await db.collection("fs.files").countDocuments(),
    "fs.chunks": await db.collection("fs.chunks").countDocuments(),
  };
}

function log(info: TestInfo, phase: string, value: unknown) {
  console.log(`[mongo][${info.project.name}][${info.title.split(":")[0]}] ${phase} ${JSON.stringify(value)}`);
}

async function shot(page: Page, info: TestInfo, name: string) {
  await page.screenshot({
    path: `${SCREENSHOT_DIR}/${info.project.name}/${name}.png`,
    fullPage: true,
    animations: "disabled",
  });
}

/** Asserts that the song document references the file and GridFS holds exactly its bytes. */
async function expectStoredInGridFs(file: StoredSongFile, expected: Buffer) {
  const { ObjectId } = await import("mongodb");
  const id = new ObjectId(file.storageKey);
  const stored = await db.collection("fs.files").findOne({ _id: id });
  expect(stored, `fs.files entry for ${file.fileName}`).not.toBeNull();
  expect(stored!.length).toBe(expected.length);
  expect(file.sizeBytes).toBe(expected.length);

  const chunks = await db
    .collection<{ files_id: ObjectId; n: number; data: { buffer: Uint8Array } }>("fs.chunks")
    .find({ files_id: id })
    .sort({ n: 1 })
    .toArray();
  expect(chunks.length, `fs.chunks entries for ${file.fileName}`).toBeGreaterThan(0);
  const bytes = Buffer.concat(chunks.map((c) => Buffer.from(c.data.buffer)));
  expect(bytes.equals(expected), `GridFS bytes of ${file.fileName}`).toBe(true);
}

/** Deletes the songs with these titles and every GridFS object they reference. */
async function removeInsertedData(titles: string[]) {
  const { ObjectId } = await import("mongodb");
  const songs = await db.collection("songs").find({ title: { $in: titles } }).toArray();
  const ids = songs
    .flatMap((song) => (song.files ?? []) as StoredSongFile[])
    .filter((f) => ObjectId.isValid(f.storageKey))
    .map((f) => new ObjectId(f.storageKey));
  await db.collection("fs.chunks").deleteMany({ files_id: { $in: ids } });
  await db.collection("fs.files").deleteMany({ _id: { $in: ids } });
  await db.collection("songs").deleteMany({ title: { $in: titles } });
  return {
    songs: await db.collection("songs").countDocuments({ title: { $in: titles } }),
    "fs.files": await db.collection("fs.files").countDocuments({ _id: { $in: ids } }),
    "fs.chunks": await db.collection("fs.chunks").countDocuments({ files_id: { $in: ids } }),
  };
}

// Larger than one GridFS chunk (255 KiB), so several chunks must be written.
const pdfBytes = Buffer.concat([
  Buffer.from("%PDF-1.4\n"),
  Buffer.from(Array.from({ length: 600_000 }, (_, i) => i % 251)),
  Buffer.from("\n%%EOF"),
]);

test("MONGO-01: PDF uploaded through the UI is stored in MongoDB GridFS", async ({ page }, info) => {
  test.setTimeout(180_000);
  const title = "E2E Mongo Upload PDF";
  const before = await counts();
  log(info, "before", before);
  inserted = { titles: [title], before };

  await loginAsConductor(page);
  await createSongViaUi(page, title);

  await page
    .locator('input[type="file"][accept="application/pdf,.pdf"]')
    .setInputFiles({ name: "partitura-e2e.pdf", mimeType: "application/pdf", buffer: pdfBytes });
  await expect(page.getByTestId("song-pdf-row")).toContainText("partitura-e2e.pdf", {
    timeout: 30_000,
  });
  await shot(page, info, "mongo-01-upload-success");

  const song = await db.collection("songs").findOne({ title });
  expect(song).not.toBeNull();
  const files = song!.files as StoredSongFile[];
  expect(files).toHaveLength(1);
  expect(files[0]).toMatchObject({ type: "pdf", active: true, fileName: "partitura-e2e.pdf" });
  await expectStoredInGridFs(files[0], pdfBytes);

  const during = await counts();
  log(info, "during", during);
  expect(during.songs).toBe(before.songs + 1);
  expect(during["fs.files"]).toBe(before["fs.files"] + 1);
  expect(during["fs.chunks"]).toBeGreaterThanOrEqual(before["fs.chunks"] + 3);

  await page.reload();
  await expect(page.getByTestId("song-pdf-row")).toContainText("partitura-e2e.pdf", {
    timeout: 30_000,
  });
  await shot(page, info, "mongo-01-after-reload");

  // Download through the UI and compare with the uploaded bytes.
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 30_000 }),
    page.getByTestId("song-pdf-row").getByRole("button", { name: "Baixar" }).click(),
  ]);
  const downloaded = fs.readFileSync(await download.path());
  expect(downloaded.equals(pdfBytes)).toBe(true);

  // Open through the UI: the file opens in a new tab and no error is shown.
  const [popup] = await Promise.all([
    page.waitForEvent("popup", { timeout: 30_000 }),
    page.getByTestId("song-pdf-row").getByRole("button", { name: "Abrir" }).click(),
  ]);
  await page.waitForTimeout(800);
  await expect(page.getByTestId("song-file-error")).toHaveCount(0);
  await popup.close().catch(() => undefined);

  const read = await page.request.get(`/api/files/${files[0].storageKey}`);
  expect(read.status()).toBe(200);
  expect(read.headers()["content-type"]).toBe("application/pdf");
  expect((await read.body()).equals(pdfBytes)).toBe(true);
});

test("MONGO-02: local folder import adds a Tenor to a song with PDF, Soprano and Contralto, all in GridFS", async ({
  page,
}, info) => {
  test.setTimeout(240_000);
  const title = "E2E Mongo Import";
  // Not decodable as audio on purpose: the browser keeps the original bytes, so sizes are exact.
  const audio = {
    Soprano: Buffer.from("soprano-bytes-".repeat(400)),
    Alto: Buffer.from("contralto-bytes-".repeat(500)),
    Tenor: Buffer.from("tenor-bytes-".repeat(600)),
  };
  const before = await counts();
  log(info, "before", before);

  const baseDir = fs.mkdtempSync(path.join(os.tmpdir(), "choir-mongo-import-"));
  const folder = path.join(baseDir, "Acervo");
  fs.mkdirSync(path.join(folder, title), { recursive: true });
  fs.writeFileSync(path.join(folder, title, `${title} - Tenor.mp3`), audio.Tenor);
  inserted = { titles: [title], before, tempDir: baseDir };

  await loginAsConductor(page);
  const songId = await createSongViaUi(page, title);

  await page
    .locator('input[type="file"][accept="application/pdf,.pdf"]')
    .setInputFiles({ name: "partitura.pdf", mimeType: "application/pdf", buffer: pdfBytes });
  await expect(page.getByTestId("song-pdf-row")).toContainText("partitura.pdf", { timeout: 30_000 });

  for (const [voice, fileName, bytes] of [
    ["Soprano (S)", "soprano.mp3", audio.Soprano],
    ["Contralto (C)", "contralto.mp3", audio.Alto],
  ] as const) {
    const row = page.locator("li", { hasText: voice });
    await row
      .locator('input[type="file"]')
      .setInputFiles({ name: fileName, mimeType: "audio/mpeg", buffer: bytes });
    await expect(row).toContainText(fileName, { timeout: 30_000 });
  }

  const seeded = await db.collection("songs").findOne({ id: songId });
  expect((seeded!.files as StoredSongFile[]).map((f) => f.label).sort()).toEqual([
    "Alto",
    "PDF",
    "Soprano",
  ]);

  await page.goto("/importar");
  await page.locator('input[type="file"][webkitdirectory]').setInputFiles(folder);
  await expect(page).toHaveURL(/\/importar\/job-[^/]+$/, { timeout: 30_000 });
  await page.getByRole("button", { name: "Iniciar importação" }).click();

  await expect(page.getByTestId("import-progress-title")).toHaveText("Importação concluída", {
    timeout: 60_000,
  });
  await expect(page.getByTestId("import-file-row")).toHaveAttribute("data-status", "done");
  await shot(page, info, "mongo-02-import-success");

  const songs = await db.collection("songs").find({ title }).toArray();
  expect(songs, "the import must reuse the existing song").toHaveLength(1);
  const files = songs[0].files as StoredSongFile[];
  const active = files.filter((f) => f.active);
  expect(active.map((f) => f.label).sort()).toEqual(["Alto", "PDF", "Soprano", "Tenor"]);
  expect(files).toHaveLength(4);
  const byLabel = new Map(active.map((f) => [f.label, f]));
  await expectStoredInGridFs(byLabel.get("PDF")!, pdfBytes);
  await expectStoredInGridFs(byLabel.get("Soprano")!, audio.Soprano);
  await expectStoredInGridFs(byLabel.get("Alto")!, audio.Alto);
  await expectStoredInGridFs(byLabel.get("Tenor")!, audio.Tenor);

  const during = await counts();
  log(info, "during", during);
  expect(during.songs).toBe(before.songs + 1);
  expect(during["fs.files"]).toBe(before["fs.files"] + 4);
  expect(during["fs.chunks"]).toBeGreaterThanOrEqual(before["fs.chunks"] + 6);

  await page.goto(`/biblioteca/${songId}`);
  await page.reload();
  await expect(page.locator("li", { hasText: "Tenor (T)" })).toContainText("Tenor.mp3", {
    timeout: 30_000,
  });
  await expect(page.locator("li", { hasText: "Soprano (S)" })).toContainText("soprano.mp3");
  await expect(page.locator("li", { hasText: "Contralto (C)" })).toContainText("contralto.mp3");
  await expect(page.getByTestId("song-pdf-row")).toContainText("partitura.pdf");
  await shot(page, info, "mongo-02-song-after-reload");
});
