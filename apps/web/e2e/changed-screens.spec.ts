import { expect, test } from "@playwright/test";
import type { Db, MongoClient } from "mongodb";
import {
  CHOIR_ID,
  SCREENSHOT_DIR,
  connectTestDb,
  createSongViaUi,
  loginAsConductor,
  resetTestDb,
  warmUpRoutes,
} from "./support/app";

let client: MongoClient;
let db: Db;

test.beforeAll(async ({}, info) => {
  test.setTimeout(240_000);
  ({ client, db } = await connectTestDb());
  await warmUpRoutes(info.project.use.baseURL!);
});

test.afterAll(async () => {
  if (db) await resetTestDb(db);
  await client?.close();
});

test("screenshots of the screens changed by fix-seguranca-e-upload-com-fallback", async ({
  page,
}, info) => {
  test.setTimeout(360_000);
  await resetTestDb(db);
  const shot = (name: string) =>
    page.screenshot({
      path: `${SCREENSHOT_DIR}/${info.project.name}/screen-${name}.png`,
      fullPage: true,
    });

  /** A dev-server full reload can interrupt a navigation; retry until the screen is up. */
  const visit = (path: string, ready: () => Promise<unknown>) =>
    expect(async () => {
      await page.goto(path);
      await ready();
    }).toPass({ timeout: 90_000 });
  const seen = (selector: string) => () =>
    expect(page.locator(selector).first()).toBeVisible({ timeout: 15_000 });

  await loginAsConductor(page);
  const songId = await createSongViaUi(page, "Grandioso És Tu");
  await page
    .locator('input[type="file"][accept="application/pdf,.pdf"]')
    .setInputFiles({
      name: "grandioso.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4 screenshot"),
    });
  await expect(page.getByTestId("song-pdf-row")).toBeVisible({ timeout: 30_000 });
  const soprano = page.locator("li", { hasText: "Soprano (S)" });
  await soprano.locator('input[type="file"]').setInputFiles({
    name: "grandioso-soprano.mp3",
    mimeType: "audio/mpeg",
    buffer: Buffer.from("soprano"),
  });
  await expect(soprano).toContainText("grandioso-soprano.mp3", { timeout: 30_000 });
  await shot("biblioteca-song");

  // A record that points to a file the BFF does not have.
  const now = new Date().toISOString();
  await db.collection("songs").insertOne({
    id: "legacy-song",
    choirId: CHOIR_ID,
    presentationId: "",
    title: "Hino antigo",
    titleNorm: "hino antigo",
    note: null,
    published: true,
    status: "ativa",
    deleteAt: null,
    files: [{
      id: "legacy-file", songId: "legacy-song", type: "pdf", label: "PDF",
      fileName: "antigo.pdf", storageKey: "0123456789abcdef01234567",
      mimeType: "application/pdf", sizeBytes: 10, active: true, uploadedAt: now,
    }],
    createdAt: now,
    updatedAt: now,
  });
  // The dev server may force a full reload while it compiles a route for the first time.
  await expect(async () => {
    await page.goto("/biblioteca/legacy-song");
    await page
      .getByTestId("song-pdf-row")
      .getByRole("button", { name: "Baixar" })
      .click({ timeout: 10_000 });
    await expect(page.getByTestId("song-file-error")).toContainText("Arquivo indisponível", {
      timeout: 15_000,
    });
  }).toPass({ timeout: 90_000 });
  await shot("biblioteca-file-unavailable");

  // The dev server may force a full reload while it compiles a route for the first time.
  await expect(async () => {
    await page.goto("/biblioteca");
    await expect(page.getByText("Grandioso És Tu").first()).toBeVisible({ timeout: 10_000 });
  }).toPass({ timeout: 60_000 });
  await shot("biblioteca-list");

  await expect(async () => {
    await page.goto("/");
    await expect(page.getByTestId("conductor-greeting")).toBeVisible({ timeout: 10_000 });
  }).toPass({ timeout: 60_000 });
  await shot("home-conductor");

  await visit("/importar", seen('input[type="file"][webkitdirectory] >> xpath=..'));
  await shot("importar");

  await visit("/configuracoes", seen("#settings-choir-name"));
  await shot("configuracoes");

  // Gerenciar lists songs grouped by presentation.
  await db.collection("presentations").insertOne({
    id: "screens-presentation", choirId: CHOIR_ID, name: "Culto de Domingo",
    status: "publicada", order: 1, driveUrl: null, published: true, songs: [],
    createdAt: now, updatedAt: now,
  });
  await db.collection("songs").updateOne({ id: songId }, { $set: { presentationId: "screens-presentation" } });
  await visit("/gerenciar", () =>
    expect(page.getByText("Grandioso És Tu").first()).toBeVisible({ timeout: 15_000 })
  );
  await page.getByText("Grandioso És Tu").first().click();
  await shot("gerenciar-musicas");
  await page.getByRole("tab", { name: "Apresentações / Temas" }).click();
  await shot("gerenciar-apresentacoes");

  await visit("/apresentacoes", () =>
    page.getByRole("button", { name: "Nova apresentação" }).click({ timeout: 15_000 })
  );
  await page.getByLabel("Nome da apresentação").fill("Cantata de Natal");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Cantata de Natal")).toBeVisible({ timeout: 15_000 });
  await shot("apresentacoes");

  // Purge failure message.
  await db.collection("songs").updateOne(
    { id: songId },
    { $set: { deleteAt: new Date(Date.now() + 25 * 86400000).toISOString() } }
  );
  await page.route("**/api/trash/purge", async (route) => {
    const body = route.request().postDataJSON() as { ids?: string[] };
    if (body.ids) {
      await route.fulfill({ status: 500, contentType: "application/json", body: '{"error":"x"}' });
      return;
    }
    await route.continue();
  });
  await visit("/lixeira", () =>
    expect(page.getByTestId("trash-list")).toBeVisible({ timeout: 15_000 })
  );
  await page.getByTestId("trash-empty-now").click();
  await expect(page.getByTestId("confirm-dialog")).toBeVisible();
  await page.getByTestId("confirm-dialog-confirm").click();
  await expect(page.getByText("Não foi possível excluir definitivamente")).toBeVisible();
  await shot("lixeira-purge-error");
  await page.unroute("**/api/trash/purge");

  // Import with one failed file.
  let failNext = true;
  await page.route(/\/api\/songs\/[^/]+\/files$/, async (route) => {
    const body = route.request().postDataBuffer()?.toString("latin1") ?? "";
    if (failNext && body.includes("Aleluia - Tenor.mp3")) {
      failNext = false;
      await route.abort("connectionfailed");
      return;
    }
    await route.continue();
  });
  const fs = await import("node:fs");
  const os = await import("node:os");
  const path = await import("node:path");
  const baseDir = fs.mkdtempSync(path.join(os.tmpdir(), "choir-shots-"));
  try {
    const folder = path.join(baseDir, "Acervo");
    fs.mkdirSync(path.join(folder, "Aleluia"), { recursive: true });
    for (const voice of ["Soprano", "Tenor"]) {
      fs.writeFileSync(path.join(folder, "Aleluia", `Aleluia - ${voice}.mp3`), `audio-${voice}`);
    }
    await expect(async () => {
      await page.goto("/importar");
      await page
        .locator('input[type="file"][webkitdirectory]')
        .setInputFiles(folder, { timeout: 10_000 });
    }).toPass({ timeout: 90_000 });
    await expect(page).toHaveURL(/\/importar\/job-[^/]+$/, { timeout: 30_000 });
    await page.getByRole("button", { name: "Iniciar importação" }).click();
    await expect(page.getByTestId("import-retry")).toBeVisible({ timeout: 60_000 });
    await shot("importar-progresso-falha");
    await page.getByTestId("import-retry").click();
    await expect(page.getByTestId("import-progress-title")).toHaveText("Importação concluída", {
      timeout: 60_000,
    });
    await shot("importar-progresso-concluida");
  } finally {
    fs.rmSync(baseDir, { recursive: true, force: true });
  }
});
