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


test.describe("Consistent Header, Global Settings & Manage Tabs", () => {
  test("keeps fixed choir identity in header and shows Settings nav for conductor across all screens", async ({
    page,
  }) => {
    await loginAsConductor(page);
    for (const routePath of ["/", "/repertorio", "/gerenciar", "/configuracoes"]) {
      await page.goto(routePath);
      const header = page.locator("header");
      await expect(header.getByText("Coral Jardim Alvorada")).toBeVisible();
      await page.getByTestId("avatar-menu-button").click();
      await expect(
        page.getByTestId("avatar-menu-dropdown").getByRole("menuitem", { name: "Configurações" })
      ).toBeVisible();
    }
  });

  test("has no Google Drive or Dropbox option in Settings, Import or Manage tabs", async ({
    page,
  }) => {
    await loginAsConductor(page);

    await page.goto("/configuracoes");
    await expect(page.getByRole("heading", { name: "Configurações" })).toBeVisible();
    await expect(page.locator("main")).not.toContainText(/Google Drive|Dropbox/);
    await expect(page.getByLabel("Provedor de armazenamento")).toHaveCount(0);

    await page.goto("/importar");
    await expect(page.locator("main h1")).toBeVisible();
    await expect(page.locator("main")).not.toContainText(/Google Drive|Dropbox/);

    await page.goto("/gerenciar");
    await expect(page.getByRole("heading", { name: "Gerenciar Coral" })).toBeVisible();

    const tabSongs = page.getByRole("tab", { name: "Músicas" });
    const tabImport = page.getByRole("tab", { name: "Importar Pasta" });
    const tabPresentations = page.getByRole("tab", { name: "Apresentações / Temas" });

    await expect(tabSongs).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("heading", { name: "Nova Música" })).toBeVisible();

    await tabImport.click();
    await expect(tabImport).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("button", { name: "Selecionar pasta" })).toBeVisible();

    await tabPresentations.click();
    await expect(tabPresentations).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("main")).not.toContainText(/Google Drive|Dropbox/);
    await expect(page.getByLabel("Provedor de armazenamento")).toHaveCount(0);

    await page.getByRole("button", { name: "+ Puxar / Nova música" }).click();
    await expect(tabSongs).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("heading", { name: "Nova Música" })).toBeVisible();
  });
});
