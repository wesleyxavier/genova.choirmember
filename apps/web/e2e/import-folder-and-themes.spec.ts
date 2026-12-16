import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

async function stubStorageApi(page: Page) {
  await page.route("**/api/storage/providers", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        providers: [{ id: "dropbox", name: "Dropbox", configured: true }],
      }),
    });
  });

  await page.route("**/api/storage/dropbox/upload", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ path: "/mock/uploaded", id: "mock-id" }),
    });
  });
}

function createTempThemeFolder(): string {
  const baseDir = fs.mkdtempSync(path.join(os.tmpdir(), "choir-theme-"));
  const themeDir = path.join(baseDir, "Cantata_Pascoa");
  fs.mkdirSync(path.join(themeDir, "Letras"), { recursive: true });
  fs.mkdirSync(path.join(themeDir, "Partituras"), { recursive: true });
  fs.mkdirSync(path.join(themeDir, "Hosana"), { recursive: true });

  fs.writeFileSync(
    path.join(themeDir, "Letras", "hosana_letra.pdf"),
    "%PDF-1.4 mock lyrics"
  );
  fs.writeFileSync(
    path.join(themeDir, "Partituras", "hosana_partitura.pdf"),
    "%PDF-1.4 mock sheet"
  );
  fs.writeFileSync(
    path.join(themeDir, "Hosana", "Hosana - Soprano.mp3"),
    "mock-audio-soprano"
  );
  fs.writeFileSync(
    path.join(themeDir, "Hosana", "Hosana - Tenor.mp3"),
    "mock-audio-tenor"
  );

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
  test.beforeEach(async ({ page }) => {
    await stubStorageApi(page);
  });

  test("imports folder via modal, edits names, adds song folder, drags track, and confirms", async ({
    page,
  }) => {
    const themeDir = createTempThemeFolder();

    try {
      await page.goto("/gerenciar");
      await expect(
        page.getByRole("heading", { name: "Gerenciar Coral" })
      ).toBeVisible();

      await page.getByRole("tab", { name: "Importar Pasta" }).click();
      const folderInput = page.getByTestId("folder-import-input");
      await folderInput.setInputFiles(themeDir);

      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect(
        dialog.getByText("Organizar pasta importada")
      ).toBeVisible();

      const rootInput = dialog.getByLabel("Nome da pasta raiz / tema");
      await rootInput.fill("Cantata_Pascoa_Editada");

      const lyricsPdfInput = dialog.getByLabel("hosana_letra.pdf");
      await lyricsPdfInput.fill("hosana_letra_revisada.pdf");

      const songTitleInput = dialog.getByLabel("Título da música: Hosana");
      await songTitleInput.fill("Hosana Editada");

      await dialog.getByRole("button", { name: "+ Nova pasta de música" }).click();
      await expect(
        dialog.getByLabel("Título da música: Nova Música 2")
      ).toBeVisible();

      const trackItem = dialog.locator('[data-testid^="track-item-"]').first();
      const targetFolder = dialog
        .locator('[data-testid^="song-folder-"]')
        .nth(1);
      await trackItem.dragTo(targetFolder);

      await expect(targetFolder.locator('[data-testid^="track-item-"]')).toHaveCount(
        1
      );

      await dialog.getByRole("button", { name: "Confirmar importação" }).click();
      await expect(dialog).toBeHidden();
      await expect(page.getByText(/Pasta importada/)).toBeVisible();
      await page.getByRole("tab", { name: "Músicas" }).click();
      await expect(page.getByText("Cantata_Pascoa_Editada").first()).toBeVisible();
      await expect(page.getByText("Hosana Editada").first()).toBeVisible();
    } finally {
      fs.rmSync(path.dirname(themeDir), { recursive: true, force: true });
    }
  });

  test("shows missing-PDF alert when viewing a standalone song without PDFs", async ({
    page,
  }) => {
    const standaloneDir = createTempStandaloneFolderWithoutPdf();

    try {
      await page.goto("/gerenciar");
      await expect(
        page.getByRole("heading", { name: "Gerenciar Coral" })
      ).toBeVisible();

      await page.getByRole("tab", { name: "Importar Pasta" }).click();
      const folderInput = page.getByTestId("folder-import-input");
      await folderInput.setInputFiles(standaloneDir);

      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await dialog.getByRole("button", { name: "Confirmar importação" }).click();
      await expect(dialog).toBeHidden();

      await page.goto("/repertorio");
      await expect(
        page.getByRole("heading", { name: "Repertório" })
      ).toBeVisible();

      await page.getByRole("button", { name: /Aleluia_Avulsa/ }).click();

      const viewerDialog = page.getByRole("dialog");
      await expect(viewerDialog).toBeVisible();
      await expect(viewerDialog.getByRole("alert")).toContainText(
        "Atenção: música sem PDF"
      );
      await expect(viewerDialog.getByRole("alert")).toContainText(
        "Esta música não possui PDF de letra ou partitura."
      );
    } finally {
      fs.rmSync(path.dirname(standaloneDir), { recursive: true, force: true });
    }
  });
});
