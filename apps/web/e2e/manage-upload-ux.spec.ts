import { expect, test } from "@playwright/test";
import type { Db, MongoClient } from "mongodb";
import { connectTestDb, createSongViaUi, loginAsConductor, resetTestDb } from "./support/app";

let client: MongoClient;
let db: Db;

test.beforeAll(async () => {
  ({ client, db } = await connectTestDb());
});

test.afterAll(async () => {
  await client?.close();
});

test.beforeEach(async () => {
  await resetTestDb(db);
});

test.describe("Manage Upload UX", () => {
  test("queues dropzone files in Nova Música and stores them through the BFF on save", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    let uploadCalls = 0;
    page.on("request", (request) => {
      if (request.method() === "POST" && /\/api\/songs\/[^/]+\/files$/.test(request.url())) {
        uploadCalls += 1;
      }
    });

    await loginAsConductor(page);
    await page.goto("/gerenciar");
    await expect(page.getByRole("heading", { name: "Gerenciar Coral" })).toBeVisible();

    await expect(page.getByRole("heading", { name: "Nova Música" })).toBeVisible();
    await expect(page.getByTestId("song-dropzone")).toBeVisible();
    await expect(page.locator("#song-folder-input")).toHaveCount(0);
    await expect(
      page.getByText(/Sugestão: envie ao menos a partitura em PDF/i)
    ).toBeVisible();
    await expect(page.getByText("Nenhum arquivo enviado ainda.")).toBeVisible();

    await page.getByTestId("song-dropzone-input").setInputFiles([
      { name: "Hino Novo.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 fake pdf 1") },
      { name: "Hino Novo Partitura.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 fake pdf 2") },
      { name: "Hino Novo Soprano.mp3", mimeType: "audio/mpeg", buffer: Buffer.from("fake mp3") },
    ]);

    await expect(page.locator("#song-title-input")).toHaveValue("Hino Novo");
    await expect(page.getByTestId("queued-file-0")).toBeVisible();
    await expect(page.getByTestId("queued-file-1")).toBeVisible();
    await expect(page.getByTestId("queued-file-2")).toBeVisible();
    await expect(page.getByText(/Hino Novo\.pdf/)).toBeVisible();
    await expect(page.getByText(/Hino Novo Partitura\.pdf/)).toBeVisible();
    await expect(page.getByText(/Hino Novo Soprano\.mp3/)).toBeVisible();
    expect(uploadCalls).toBe(0);

    await page.getByRole("button", { name: "Salvar" }).first().click();
    await expect(page.getByText("Música salva com sucesso.")).toBeVisible({ timeout: 60_000 });
    expect(uploadCalls).toBe(3);
    // With no presentation yet, the song gets the default one and shows in the list.
    await expect(page.getByText("Repertório Geral").first()).toBeVisible();
    await expect(page.getByText("Hino Novo", { exact: true }).first()).toBeVisible();

    const song = await db.collection("songs").findOne({ title: "Hino Novo" });
    const files = song!.files as Array<{ fileName: string; active: boolean }>;
    expect(files.filter((f) => f.active).map((f) => f.fileName).sort()).toEqual([
      "Hino Novo Partitura.pdf",
      "Hino Novo Soprano.mp3",
      "Hino Novo.pdf",
    ]);
    expect(await db.collection("fs.files").countDocuments()).toBe(3);
  });

  test("UC-01 3a: a failed upload shows the error on the row and leaves the song unchanged", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await loginAsConductor(page);
    const songId = await createSongViaUi(page, "Hino Sem Alteracao");
    const input = page.locator('input[type="file"][accept="application/pdf,.pdf"]');
    await input.setInputFiles({
      name: "original.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4 original"),
    });
    await expect(page.getByTestId("song-pdf-row")).toContainText("original.pdf", { timeout: 30_000 });
    const before = await db.collection("songs").findOne({ id: songId });

    await page.route(/\/api\/songs\/[^/]+\/files$/, (route) =>
      route.fulfill({ status: 500, contentType: "application/json", body: '{"error":"forced"}' })
    );
    await input.setInputFiles({
      name: "replacement.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4 replacement"),
    });

    await expect(page.getByTestId("song-upload-error")).toContainText(
      "Não foi possível enviar o arquivo"
    );
    await expect(page.getByTestId("song-pdf-row")).toContainText("original.pdf");
    const after = await db.collection("songs").findOne({ id: songId });
    expect(after).toEqual(before);
    expect(await db.collection("fs.files").countDocuments()).toBe(1);
  });
});
