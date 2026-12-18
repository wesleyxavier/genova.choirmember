import { expect, type Locator, type Page, test } from "@playwright/test";
import type { Db, MongoClient } from "mongodb";
import {
  CHOIR_ID,
  connectTestDb,
  loginAsConductor,
  loginInChoristerMode,
  resetTestDb,
  SCREENSHOT_DIR,
  warmUpRoutes,
} from "./support/app";

/** Geometry measured on the Etapa 1 design file, frames "Início — Regente" and "Início — Coralista". */

let client: MongoClient;
let db: Db;

test.beforeAll(async ({}, testInfo) => {
  testInfo.setTimeout(180_000);
  ({ client, db } = await connectTestDb());
  await resetTestDb(db);
  await warmUpRoutes(testInfo.project.use.baseURL!);
});

test.afterAll(async () => {
  await client?.close();
});

test.beforeEach(async () => {
  await resetTestDb(db);
  await db.collection("choirs").updateOne({ id: CHOIR_ID }, { $set: { regenteName: "Carlos Silva" } });
});

async function seedChoristerProfile(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem(
      "choirmember_chorister_profile_v1",
      JSON.stringify({ name: "Ana Silva", voiceId: "v-s", voiceName: "Soprano", onboarded: true })
    );
  });
}

async function expectBox(
  locator: Locator,
  expected: { x?: number; y?: number; width?: number; height?: number },
  tolerance = 1
): Promise<void> {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  for (const [key, value] of Object.entries(expected)) {
    const actual = box![key as keyof typeof expected];
    expect(Math.abs(actual - value), `${key}: ${actual} vs ${value}`).toBeLessThanOrEqual(tolerance);
  }
}

test.describe("App header", () => {
  test.setTimeout(120_000);

  test("conductor header matches the 1280 px frame", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 620 });
    await loginAsConductor(page);
    await page.goto("/");

    const header = page.locator("header");
    await expect(page.getByTestId("avatar-initials")).toHaveText("CS");
    await expectBox(header, { x: 0, y: 0, width: 1280, height: 65 });
    await expectBox(page.getByTestId("brand-logo"), { x: 40, y: 13, width: 168.9, height: 38 });

    const pills = header.locator("[data-nav-pill]");
    await expect(pills).toHaveText(["Início", "Apresentações", "Biblioteca", "Recados"]);
    const expected = [
      { x: 240.9, width: 64.5 },
      { x: 309.3, width: 129.2 },
      { x: 442.5, width: 93.9 },
      { x: 540.5, width: 85.9 },
    ];
    for (const [index, box] of expected.entries()) {
      await expectBox(pills.nth(index), { ...box, y: 15.5, height: 33 }, 2);
      const link = await pills.nth(index).locator("..").boundingBox();
      expect(link!.height).toBeGreaterThanOrEqual(44);
    }
    await expect(header.locator('a[aria-current="page"]:visible')).toHaveText("Início");

    const button = page.getByTestId("avatar-menu-button");
    await expect(button).toContainText("Modo regente");
    await expectBox(button, { x: 1066.3, y: 10, width: 173.7, height: 44 }, 2);
    await expectBox(page.getByTestId("avatar-initials"), { y: 15, width: 34, height: 34 });

    await page.screenshot({ path: `${SCREENSHOT_DIR}/menu/regente-1280.png` });

    await button.click();
    const menu = page.getByTestId("avatar-menu-dropdown");
    await expectBox(menu, { x: 878, y: 70, width: 338 }, 2);
    await expect(menu).toContainText("Carlos Silva");
    await expect(menu.getByRole("menuitemradio", { name: /^Regente/ })).toHaveAttribute("aria-checked", "true");
    for (const name of ["Importar", "Configurações", "Lixeira", "Sair"]) {
      await expect(menu.getByRole("menuitem", { name, exact: true })).toBeVisible();
    }
    for (const control of await menu.locator("a, button").all()) {
      expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    await page.screenshot({ path: `${SCREENSHOT_DIR}/menu/regente-1280-menu-aberto.png` });

    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
  });

  test("chorister header matches the 390 px frame", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await seedChoristerProfile(page);
    await loginInChoristerMode(page, "/");

    const header = page.locator("header");
    await expect(page.getByTestId("avatar-initials")).toHaveText("CS");
    await expectBox(header, { x: 0, y: 0, width: 390, height: 105 });
    await expectBox(page.getByTestId("brand-logo"), { x: 16, y: 19, width: 133.3, height: 30 });
    await expectBox(page.getByTestId("avatar-menu-button"), { x: 330, y: 12, width: 44, height: 44 });
    await expectBox(page.getByTestId("avatar-initials"), { x: 335, y: 17, width: 34, height: 34 });

    const tabs = header.locator("nav:visible a");
    await expect(tabs).toHaveText(["Início", "Repertório", "Recados"]);
    for (const [index, x] of [16, 136.7, 257.3].entries()) {
      await expectBox(tabs.nth(index), { x, y: 60, width: 116.7, height: 44 });
    }

    await expect(page.getByTestId("chorister-greeting")).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/menu/coralista-390.png` });
  });

  test("conductor in chorister mode switches back to conductor mode without PIN and can sign out", async ({ page }) => {
    await seedChoristerProfile(page);
    await loginInChoristerMode(page, "/");
    await expect(page.getByTestId("chorister-greeting")).toBeVisible();

    await page.getByTestId("avatar-menu-button").click();
    const menu = page.getByTestId("avatar-menu-dropdown");
    await expect(menu.getByRole("menuitem", { name: "Trocar naipe" })).toHaveAttribute("href", "/bem-vindo");
    await expect(menu.getByRole("menuitem", { name: "Lixeira" })).toHaveCount(0);
    await expect(menu.getByTestId("logout-button")).toBeVisible();
    await menu.getByRole("menuitemradio", { name: /^Regente/ }).click();

    await expect(page.getByTestId("conductor-greeting")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("avatar-initials")).toHaveText("CS");
  });

  test("language selector in the avatar menu translates the menu in PT, EN and ES", async ({ page }) => {
    await seedChoristerProfile(page);
    await loginInChoristerMode(page, "/");
    await expect(page.getByTestId("chorister-greeting")).toBeVisible();

    const links = page.locator("header nav:visible a");
    await page.getByTestId("avatar-menu-button").click();
    await page.getByTestId("lang-en").click();
    await expect(links).toHaveText(["Home", "Repertoire", "Notices"]);
    await page.getByTestId("lang-es").click();
    await expect(links).toHaveText(["Inicio", "Repertorio", "Avisos"]);
    await page.getByTestId("lang-pt").click();
    await expect(links).toHaveText(["Início", "Repertório", "Recados"]);
  });

  test("first-access screen shows only the logo and the avatar menu", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await loginInChoristerMode(page, "/bem-vindo");

    const header = page.locator("header");
    await expectBox(header, { height: 69 });
    await expect(header.locator("nav")).toHaveCount(0);
    await page.getByTestId("avatar-menu-button").click();
    await expect(page.getByTestId("lang-en")).toBeVisible();
  });
});
