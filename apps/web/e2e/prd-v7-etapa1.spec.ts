import { expect, test } from "@playwright/test";
import type { Db, MongoClient } from "mongodb";
import {
  CHOIR_ID,
  REGENTE_EMAIL,
  REGENTE_PIN,
  SCREENSHOT_DIR,
  connectTestDb,
  loginAsConductor,
  loginInChoristerMode,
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
  await client?.close();
});

test.beforeEach(async () => {
  await resetTestDb(db);
});

test.describe("PRD v7 Etapa 1 & Dashboard 7C", () => {
  test.setTimeout(180_000);

  test("7C visuals: storage bar 300 MB, neutral prep badge, full language labels, chorister card", async ({
    page,
  }, info) => {
    await db.collection("presentations").insertMany([
      {
        id: "p-pub",
        choirId: CHOIR_ID,
        name: "Culto de Natal",
        status: "publicada",
        order: 1,
        driveUrl: null,
        published: true,
        dates: ["2027-12-20"],
        songs: [],
      },
      {
        id: "p-prep",
        choirId: CHOIR_ID,
        name: "Ensaio Páscoa",
        status: "preparacao",
        order: 2,
        driveUrl: null,
        published: false,
        dates: ["2028-04-10"],
        songs: [],
      },
    ]);

    await loginAsConductor(page, "/");
    await expect(page.getByTestId("storage-usage-card")).toBeVisible();
    await expect(page.getByTestId("storage-usage-card").getByRole("progressbar")).toHaveAttribute(
      "aria-valuemax",
      "300"
    );

    await page.getByTestId("avatar-menu-button").click();
    await expect(page.getByTestId("lang-pt")).toHaveAttribute("aria-label", "Português (Brasil)");
    await expect(page.getByTestId("lang-en")).toHaveAttribute("aria-label", "English");
    await expect(page.getByTestId("lang-es")).toHaveAttribute("aria-label", "Español");
    await page.keyboard.press("Escape");

    await page.goto("/apresentacoes");
    const prepBadge = page.getByTestId("presentations-list").getByText("Em preparação");
    await expect(prepBadge).toBeVisible();
    await expect(prepBadge).toHaveCSS("background-color", "rgb(238, 240, 239)");

    // Screenshot desktop & mobile conductor / & /apresentacoes
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await expect(page.getByTestId("conductor-greeting")).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/${info.project.name}/v7-conductor-desktop.png`, fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByTestId("conductor-greeting")).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/${info.project.name}/v7-conductor-mobile.png`, fullPage: true });

    // Chorister green card without "Ver as músicas"
    await page.addInitScript(() => {
      localStorage.setItem(
        "choirmember_chorister_profile_v1",
        JSON.stringify({ voiceId: "v-s", voiceName: "Soprano", onboarded: true })
      );
    });
    await loginInChoristerMode(page, "/");
    const nextCard = page.getByTestId("home-next-presentation");
    await expect(nextCard).toBeVisible();
    await expect(nextCard).not.toContainText("Ver as músicas");
    await page.screenshot({ path: `${SCREENSHOT_DIR}/${info.project.name}/v7-chorister-mobile.png`, fullPage: true });
  });

  test("R3 & R3b: multi-dates, period validation, scheduled badge, loose songs and Repertório > Todas as músicas", async ({
    page,
    playwright,
    baseURL,
  }) => {
    const now = new Date().toISOString();
    await db.collection("songs").insertMany([
      {
        id: "song-loose",
        choirId: CHOIR_ID,
        presentationId: "",
        title: "Hino Solto",
        titleNorm: "hino solto",
        note: null,
        published: true,
        status: "disponivel",
        deleteAt: null,
        files: [],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "song-catalog",
        choirId: CHOIR_ID,
        presentationId: "",
        title: "Hino do Catálogo",
        titleNorm: "hino do catalogo",
        note: null,
        published: true,
        status: "disponivel",
        deleteAt: null,
        files: [],
        createdAt: now,
        updatedAt: now,
      },
    ]);

    await loginAsConductor(page, "/apresentacoes");

    // Multi-date & period validation in PresentationFormModal
    await page.getByTestId("new-presentation-btn").click();
    await page.locator("#pres-name-input").fill("Culto Especial");

    // Removing the only default date triggers atLeastOneDateError on submit
    const removeButtons = page.locator('[data-testid^="remove-date-"]');
    await removeButtons.first().click();
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByTestId("pres-form-error")).toContainText("Informe ao menos uma data.");

    // Add 2 dates + invalid active period
    await page.locator("#pres-date-input").fill("2028-05-10");
    await page.getByTestId("add-presentation-date").click();
    await page.locator("#pres-date-input").fill("2028-05-17");
    await page.getByTestId("add-presentation-date").click();

    await page.locator("#pres-active-from").fill("2028-05-20");
    await page.locator("#pres-active-until").fill("2028-05-10");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByTestId("pres-form-error")).toContainText(
      "A data de fim não pode ser anterior ao início."
    );

    // Fix period in the future -> Agendada badge for conductor, hidden for chorister
    await page.locator("#pres-active-until").fill("2028-05-25");
    await page.locator("#pres-status-select").selectOption("publicada");
    await page.getByRole("button", { name: "Salvar" }).click();

    await expect(page.getByText("Culto Especial")).toBeVisible();
    await expect(page.getByText("Agendada para 20/05")).toBeVisible();
    await expect(page.getByText(/10\/05, 17\/05/)).toBeVisible();

    // R3b: Release Hino Solto as standalone active song
    await page.locator("#loose-song-select").selectOption("song-loose");
    await page.getByTestId("release-loose-song-btn").click();
    await expect(page.getByTestId("loose-songs-list")).toContainText("Hino Solto");

    // Chorister API & Repertoire check
    const choristerApi = await playwright.request.newContext({ baseURL });
    try {
      await choristerApi.post("/api/auth/login", {
        data: { email: REGENTE_EMAIL, pin: REGENTE_PIN },
      });
      await choristerApi.post("/api/auth/mode", { data: { mode: "chorister" } });

      const presRes = await (await choristerApi.get("/api/presentations")).json();
      expect(presRes.presentations).toEqual([]);

      const activeOnly = await (
        await choristerApi.get("/api/songs?audience=chorister&onlyActive=true")
      ).json();
      expect(activeOnly.songs.map((s: { title: string }) => s.title)).toEqual(["Hino Solto"]);
    } finally {
      await choristerApi.dispose();
    }

    await page.addInitScript(() => {
      localStorage.setItem(
        "choirmember_chorister_profile_v1",
        JSON.stringify({ voiceId: "v-s", voiceName: "Soprano", onboarded: true })
      );
    });
    await loginInChoristerMode(page, "/repertorio");
    await expect(page.getByTestId("repertoire-list")).toContainText("Hino Solto");
    await expect(page.getByTestId("all-songs-section")).toContainText("Hino do Catálogo");
    await expect(page.getByTestId("all-songs-section")).toContainText("sem material ainda");
  });
});

