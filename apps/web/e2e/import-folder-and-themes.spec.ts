import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import type { Db, MongoClient } from "mongodb";
import { connectTestDb, loginAsConductor, resetTestDb } from "./support/app";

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

function createTempThemeFolder(): string {
  const baseDir = fs.mkdtempSync(path.join(os.tmpdir(), "choir-theme-"));
  const themeDir = path.join(baseDir, "Cantata_Pascoa");
  fs.mkdirSync(path.join(themeDir, "Letras"), { recursive: true });
  fs.mkdirSync(path.join(themeDir, "Partituras"), { recursive: true });
  fs.mkdirSync(path.join(themeDir, "Hosana"), { recursive: true });

  fs.writeFileSync(path.join(themeDir, "Letras", "hosana_letra.pdf"), "%PDF-1.4 mock lyrics");
  fs.writeFileSync(path.join(themeDir, "Partituras", "hosana_partitura.pdf"), "%PDF-1.4 mock sheet");
  fs.writeFileSync(path.join(themeDir, "Hosana", "Hosana - Soprano.mp3"), "mock-audio-soprano");
  fs.writeFileSync(path.join(themeDir, "Hosana", "Hosana - Tenor.mp3"), "mock-audio-tenor");

  return themeDir;
}

function createTempStandaloneFolderWithoutPdf(): string {
  const baseDir = fs.mkdtempSync(path.join(os.tmpdir(), "choir-standalone-"));
  const standaloneDir = path.join(baseDir, "Avulsa_Sem_Pdf");
  fs.mkdirSync(path.join(standaloneDir, "Aleluia_Avulsa"), { recursive: true });
  fs.writeFileSync(
    path.join(standaloneDir, "Aleluia_Avulsa", "Aleluia_Avulsa - Soprano.mp3"),
    "mock-audio-aleluia"
  );
  return standaloneDir;
}

test.describe("Folder Import, Theme Organizer & Missing PDF Alert", () => {
  test.setTimeout(150_000);

  test("imports folder via modal, edits names, adds song folder, drags track, and confirms", async ({
    page,
  }) => {
    const themeDir = createTempThemeFolder();

    try {
      await loginAsConductor(page);
      await page.goto("/gerenciar");
      await expect(page.getByRole("heading", { name: "Gerenciar Coral" })).toBeVisible();

      await page.getByRole("tab", { name: "Importar Pasta" }).click();
      await page.getByTestId("folder-import-input").setInputFiles(themeDir);

      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect(dialog.getByText("Organizar pasta importada")).toBeVisible();

      await dialog.getByLabel("Nome da pasta raiz / tema").fill("Cantata_Pascoa_Editada");
      await dialog.getByLabel("hosana_letra.pdf").fill("hosana_letra_revisada.pdf");
      await dialog.getByLabel("Título da música: Hosana").fill("Hosana Editada");

      await dialog.getByRole("button", { name: "+ Nova pasta de música" }).click();
      await expect(dialog.getByLabel("Título da música: Nova Música 2")).toBeVisible();

      // HTML5 drag needs source and target inside the viewport, also on the narrow project.
      const viewport = page.viewportSize()!;
      await page.setViewportSize({ width: viewport.width, height: 1800 });
      const trackItem = dialog.locator('[data-testid^="track-item-"]').first();
      const targetFolder = dialog.locator('[data-testid^="song-folder-"]').nth(1);
      await trackItem.dragTo(targetFolder);
      await expect(targetFolder.locator('[data-testid^="track-item-"]')).toHaveCount(1);

      await dialog.getByRole("button", { name: "Confirmar importação" }).click();
      await expect(page).toHaveURL(/\/importar\/job-.*\/progresso/, { timeout: 30_000 });
      await expect(page.getByTestId("import-progress-title")).toHaveText("Importação concluída", {
        timeout: 60_000,
      });

      const presentation = await db
        .collection("presentations")
        .findOne({ name: "Cantata_Pascoa_Editada" });
      expect(presentation).not.toBeNull();
      const song = await db.collection("songs").findOne({ title: "Hosana Editada" });
      expect(song).not.toBeNull();
      expect(song!.presentationId).toBe("");
      expect(
        (presentation!.songs as Array<{ songId: string }> | undefined)?.some(
          (ref) => ref.songId === song!.id
        )
      ).toBe(true);
      expect((song!.files as unknown[]).length).toBeGreaterThan(0);
      expect(await db.collection("fs.files").countDocuments()).toBeGreaterThan(0);

      await page.goto("/gerenciar");
      await page.getByRole("tab", { name: "Músicas" }).click();
      await expect(page.getByText("Cantata_Pascoa_Editada").first()).toBeVisible();
      await expect(page.getByText("Hosana Editada").first()).toBeVisible();
    } finally {
      fs.rmSync(path.dirname(themeDir), { recursive: true, force: true });
    }
  });

  test("shows missing-PDF alert when viewing a standalone song without PDFs", async ({ page }) => {
    const standaloneDir = createTempStandaloneFolderWithoutPdf();

    try {
      await loginAsConductor(page);
      await page.goto("/gerenciar");
      await page.getByRole("tab", { name: "Importar Pasta" }).click();
      await page.getByTestId("folder-import-input").setInputFiles(standaloneDir);

      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await dialog.getByRole("button", { name: "Confirmar importação" }).click();
      await expect(page.getByTestId("import-progress-title")).toHaveText("Importação concluída", {
        timeout: 60_000,
      });

      await page.goto("/repertorio");
      await expect(page.getByRole("heading", { name: "Repertório" })).toBeVisible();
      await page.getByRole("button", { name: /Aleluia_Avulsa/ }).click();

      const viewerDialog = page.getByRole("dialog");
      await expect(viewerDialog).toBeVisible();
      await expect(viewerDialog.getByRole("alert")).toContainText("Atenção: música sem PDF");
      await expect(viewerDialog.getByRole("alert")).toContainText(
        "Esta música não possui PDF de letra ou partitura."
      );
    } finally {
      fs.rmSync(path.dirname(standaloneDir), { recursive: true, force: true });
    }
  });

  test("UC-02: a file that fails stays marked as failed and retry finishes without duplicates", async ({
    page,
  }) => {
    const baseDir = fs.mkdtempSync(path.join(os.tmpdir(), "choir-retry-"));
    const folder = path.join(baseDir, "Acervo");
    fs.mkdirSync(path.join(folder, "Aleluia"), { recursive: true });
    for (const voice of ["Soprano", "Contralto", "Tenor"]) {
      fs.writeFileSync(path.join(folder, "Aleluia", `Aleluia - ${voice}.mp3`), `audio-${voice}`);
    }

    // One forced network failure, only for the first upload of the Tenor.
    let failNextTenor = true;
    await page.route(/\/api\/songs\/[^/]+\/files$/, async (route) => {
      const body = route.request().postDataBuffer()?.toString("latin1") ?? "";
      if (failNextTenor && body.includes("Aleluia - Tenor.mp3")) {
        failNextTenor = false;
        await route.abort("connectionfailed");
        return;
      }
      await route.continue();
    });

    try {
      await loginAsConductor(page);
      await page.goto("/importar");
      await page.locator('input[type="file"][webkitdirectory]').setInputFiles(folder);
      await expect(page).toHaveURL(/\/importar\/job-[^/]+$/, { timeout: 30_000 });
      await page.getByRole("button", { name: "Iniciar importação" }).click();

      await expect(page.getByTestId("import-progress-title")).toHaveText(
        "Alguns arquivos não foram enviados",
        { timeout: 60_000 }
      );
      await expect(page.locator('[data-testid="import-file-row"][data-status="done"]')).toHaveCount(2);
      await expect(page.locator('[data-testid="import-file-row"][data-status="error"]')).toHaveCount(1);

      await page.getByTestId("import-retry").click();
      await expect(page.getByTestId("import-progress-title")).toHaveText("Importação concluída", {
        timeout: 60_000,
      });

      const songs = await db.collection("songs").find({}).toArray();
      expect(songs).toHaveLength(1);
      const files = songs[0].files as Array<{ label: string; active: boolean }>;
      expect(files.map((f) => f.label).sort()).toEqual(["Alto", "Soprano", "Tenor"]);
      expect(files.every((f) => f.active)).toBe(true);
      expect(await db.collection("fs.files").countDocuments()).toBe(3);
    } finally {
      fs.rmSync(baseDir, { recursive: true, force: true });
    }
  });
});
