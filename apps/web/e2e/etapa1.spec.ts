import { expect, test, type Page } from "@playwright/test";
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

async function seedViaManageUi(page: Page) {
  await loginAsConductor(page);
  await page.goto("/gerenciar");
  await expect(page.getByRole("heading", { name: "Gerenciar Coral" })).toBeVisible();

  await page.getByRole("tab", { name: "Apresentações / Temas" }).click();
  await page.getByLabel("Nome da apresentação").fill("Culto de Domingo E2E");
  const savePresentationButton = page.getByRole("button", { name: "Salvar" }).first();
  await expect(savePresentationButton).toBeEnabled();
  await savePresentationButton.click();
  await expect(page.getByText("Apresentação salva com sucesso.")).toBeVisible();

  // A new presentation is born unpublished: publish it so it shows outside the editor.
  const presentation = await db.collection("presentations").findOne({ name: "Culto de Domingo E2E" });
  await page.goto(`/apresentacoes/${presentation!.id}`);
  await page.getByRole("button", { name: /^Publicar/ }).click();
  await expect(page.getByRole("button", { name: "Despublicar" })).toBeVisible();
  await page.goto("/gerenciar");

  await page.getByRole("tab", { name: "Músicas" }).click();
  for (const title of ["Grandioso És Tu", "Castelo Forte", "Hino Novo E2E"]) {
    await page.getByLabel("Título da música").fill(title);
    await page.getByRole("button", { name: "Salvar" }).first().click();
    await expect(page.getByText("Música salva com sucesso.")).toBeVisible();
    await expect(page.getByText(title).first()).toBeVisible();
  }
}

test.describe("Etapa 1 — Home, Repertoire, Manage & i18n", () => {
  test.setTimeout(120_000);

  test("UC-01: Home screen renders and switches languages (PT | EN | ES)", async ({ page }) => {
    await seedViaManageUi(page);
    await page.goto("/");

    await expect(page.locator("header").getByText("Coral Jardim Alvorada")).toBeVisible();
    await expect(page.getByTestId("conductor-greeting")).toBeVisible();
    await expect(page.getByText("Recado aos coralistas")).toBeVisible();
    await expect(page.getByText("Culto de Domingo E2E")).toBeVisible();
    await page.screenshot({ path: "test-results/screenshots/home-pt.png", fullPage: true });

    await page.getByTestId("avatar-menu-button").click();
    await page.getByTestId("lang-en").click();
    await expect(page.getByText("Note to choristers")).toBeVisible();

    await page.getByTestId("lang-es").click();
    await expect(page.getByText("Aviso a los coristas")).toBeVisible();

    await page.getByTestId("lang-pt").click();
    await expect(page.getByText("Recado aos coralistas")).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: "test-results/screenshots/home-mobile.png", fullPage: true });
  });

  test("UC-02: Repertoire search without accents and mobile screenshot", async ({ page }) => {
    await seedViaManageUi(page);
    await page.goto("/repertorio");

    await expect(page.getByRole("heading", { name: "Repertório" })).toBeVisible();
    await expect(page.getByText("Castelo Forte")).toBeVisible();
    await page.screenshot({ path: "test-results/screenshots/repertoire-desktop.png", fullPage: true });

    await page.getByPlaceholder("Buscar música pelo título...").fill("grandioso");
    await expect(page.getByText("Grandioso És Tu")).toBeVisible();
    await expect(page.getByText("Castelo Forte")).toHaveCount(0);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: "test-results/screenshots/repertoire-mobile.png", fullPage: true });
  });

  test("UC-03: Manage Repertoire CRUD and delete to the trash", async ({ page }) => {
    await seedViaManageUi(page);
    await expect(page.getByText("Hino Novo E2E").first()).toBeVisible();
    await page.screenshot({ path: "test-results/screenshots/manage-desktop.png", fullPage: true });

    const songCard = page.locator("div", { hasText: "Hino Novo E2E" }).filter({
      has: page.getByRole("button", { name: "Excluir" }),
    }).last();
    await songCard.getByRole("button", { name: "Excluir" }).click();

    await expect(page.getByText("Música movida para a lixeira.")).toBeVisible();
    await expect(page.getByText("Hino Novo E2E")).toHaveCount(0);

    await page.goto("/lixeira");
    await expect(page.getByText("Hino Novo E2E")).toBeVisible();
  });
});
