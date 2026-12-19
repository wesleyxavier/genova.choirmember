import { expect, test } from "@playwright/test";
import type { Db, MongoClient } from "mongodb";
import {
  REGENTE_EMAIL,
  REGENTE_PIN,
  connectTestDb,
  loginAsConductor,
  loginInChoristerMode,
  resetTestDb,
} from "./support/app";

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

test.afterEach(async () => {
  await db.collection("rateLimits").deleteMany({});
});

test.describe("UC-06: PIN lockout and presentation visibility", () => {
  test.setTimeout(90_000);

  test("locks the PIN after 5 wrong attempts with a different X-Forwarded-For each", async ({
    request,
  }) => {
    const attempt = (pin: string, n: number) =>
      request.post("/api/auth/login", {
        headers: { "X-Forwarded-For": `203.0.113.${n}`, "X-Real-IP": `198.51.100.${n}` },
        data: { email: REGENTE_EMAIL, pin },
      });

    for (let n = 1; n <= 4; n++) {
      expect((await attempt("000000", n)).status()).toBe(401);
    }
    expect((await attempt("000000", 5)).status()).toBe(429);
    expect((await attempt(REGENTE_PIN, 6)).status()).toBe(429);
  });

  test("hides new and in-preparation presentations from choristers until published", async ({
    page,
    playwright,
    browser,
    baseURL,
  }) => {
    await loginAsConductor(page);
    const created = await page.request.post("/api/presentations", {
      data: { name: "Sem campo published" },
    });
    expect(created.status()).toBe(201);
    const { presentation } = (await created.json()) as {
      presentation: { id: string; published: boolean };
    };
    expect(presentation.published).toBe(false);

    const prep = await page.request.post("/api/presentations", {
      data: { name: "Em preparação", status: "preparacao", published: true },
    });
    expect(prep.status()).toBe(201);

    const unauthenticated = await playwright.request.newContext({ baseURL });
    expect((await unauthenticated.get("/api/presentations")).status()).toBe(401);
    await unauthenticated.dispose();

    const chorister = await playwright.request.newContext({ baseURL });
    expect(
      (
        await chorister.post("/api/auth/login", {
          data: { email: REGENTE_EMAIL, pin: REGENTE_PIN },
        })
      ).ok()
    ).toBe(true);
    expect((await chorister.post("/api/auth/mode", { data: { mode: "chorister" } })).ok()).toBe(
      true
    );
    expect(
      (await chorister.post("/api/presentations", { data: { name: "Blocked write" } })).status()
    ).toBe(403);

    const choristerContext = await browser.newContext({ baseURL });
    const choristerPage = await choristerContext.newPage();
    await loginInChoristerMode(choristerPage, "/repertorio");
    /** The filter chips of the Repertoire screen list the presentations the chorister can see. */
    const expectOnRepertoire = async (visible: boolean) => {
      const loaded = choristerPage.waitForResponse(
        (res) => new URL(res.url()).pathname === "/api/presentations" && res.ok()
      );
      await choristerPage.goto("/repertorio");
      await loaded;
      await expect(choristerPage.getByRole("heading", { name: "Repertório" })).toBeVisible();
      await expect(choristerPage.getByText("Sem campo published")).toHaveCount(visible ? 1 : 0);
      await expect(choristerPage.getByText("Em preparação", { exact: true })).toHaveCount(0);
    };
    const visibleNames = async () => {
      const res = await chorister.get("/api/presentations");
      const json = (await res.json()) as { presentations: Array<{ name: string }> };
      return json.presentations.map((p) => p.name);
    };

    try {
      expect(await visibleNames()).toEqual([]);
      await expectOnRepertoire(false);

      // The publish button still works for a presentation created unpublished.
      await page.goto(`/apresentacoes/${presentation.id}`);
      await page.getByRole("button", { name: /^Publicar/ }).click();
      await expect(page.getByRole("button", { name: "Despublicar" })).toBeVisible({
        timeout: 15_000,
      });
      expect(await visibleNames()).toEqual(["Sem campo published"]);
      await expectOnRepertoire(true);

      await page.getByRole("button", { name: "Despublicar" }).click();
      await expect(page.getByRole("button", { name: /^Publicar/ })).toBeVisible();
      expect(await visibleNames()).toEqual([]);
    } finally {
      await choristerContext.close();
      await chorister.dispose();
    }
  });
});
