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

test.describe("Repertoire Actions", () => {
  test("has no + Mais músicas button, in the empty state and with songs", async ({
    page,
  }) => {
    await loginAsConductor(page);
    await page.goto("/repertorio");
    await expect(page.getByRole("heading", { name: "Repertório" })).toBeVisible();

    await expect(page.getByText("Nenhuma música encontrada")).toBeVisible();
    await expect(page.getByRole("link", { name: "+ Mais músicas" })).toHaveCount(0);

    await createSongViaUi(page, "Hino Sincronizado", { withPdf: true });
    await page.goto("/repertorio");
    await expect(page.getByText("Hino Sincronizado")).toBeVisible();
    await expect(page.getByRole("link", { name: "+ Mais músicas" })).toHaveCount(0);
  });
});
