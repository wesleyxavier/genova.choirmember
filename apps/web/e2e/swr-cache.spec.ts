import { expect, test, type Page, type Route } from "@playwright/test";

/**
 * swr-indexeddb-cache: UC-01 to UC-07, with the API answered by `page.route` (no backend, no database).
 * Run: `npx playwright test e2e/swr-cache.spec.ts` (Playwright starts `vite` by itself).
 * All data uses the `e2e-` prefix.
 */

type Json = Record<string, unknown>;

interface Api {
  role: "chorister" | "conductor";
  songs: Json[];
  presentations: Json[];
  notices: Json[];
  choir: Json;
  /** Delay before `/api/songs` and `/api/presentations` answer, in ms. */
  readDelayMs: number;
  /** Status for the next reads. */
  readStatus: number;
  /** The reads fail like a lost connection (no answer at all). */
  readAbort: boolean;
  requests: string[];
}

const NOW = "2026-12-20T10:00:00Z";

function song(id: string, title: string, extra: Json = {}): Json {
  return {
    id,
    choirId: "default",
    presentationId: "",
    title,
    note: null,
    published: true,
    status: "ativa",
    createdAt: NOW,
    updatedAt: NOW,
    files: [],
    ...extra,
  };
}

function createApi(overrides: Partial<Api> = {}): Api {
  return {
    role: "chorister",
    songs: [song("e2e-a", "e2e Aleluia")],
    presentations: [
      { id: "e2e-p1", choirId: "default", name: "e2e Culto", status: "current", order: 1, songs: [] },
    ],
    notices: [{ id: "e2e-n1", choirId: "default", text: "e2e Ensaio quinta", active: true, createdAt: NOW, updatedAt: NOW }],
    choir: { id: "default", slug: "default", name: "e2e Coral", church: "e2e IPB", voices: [] },
    readDelayMs: 0,
    readStatus: 200,
    readAbort: false,
    requests: [],
    ...overrides,
  };
}

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

async function mockApi(page: Page, api: Api) {
  await page.route("**/config.json", (route) => json(route, { apiBaseUrl: "" }));
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    api.requests.push(`${request.method()} ${path}${url.search}`);

    if (path === "/api/auth/session") {
      return json(route, { authenticated: true, role: api.role, mode: api.role });
    }
    if (path === "/api/auth/logout") return json(route, { ok: true });
    if (path === "/api/storage/usage") return json(route, { bytes: 0 });

    if (request.method() === "GET") {
      if (api.readDelayMs) await new Promise((resolve) => setTimeout(resolve, api.readDelayMs));
      if (api.readAbort) return route.abort("internetdisconnected");
      if (api.readStatus !== 200) return json(route, { error: "boom" }, api.readStatus);
      if (path === "/api/songs") return json(route, { songs: api.songs });
      if (path === "/api/presentations") return json(route, { presentations: api.presentations });
      if (path === "/api/notices") return json(route, { notices: api.notices });
      if (path === "/api/choir") return json(route, { choir: api.choir });
    }
    if (request.method() === "POST" && path === "/api/notices") {
      const body = request.postDataJSON() as Json;
      return json(route, { notice: { id: "e2e-n2", choirId: "default", active: true, createdAt: NOW, updatedAt: NOW, ...body } }, 201);
    }
    return json(route, {}, 404);
  });
}

/** Makes every snapshot older than 30 s, so the next read revalidates. */
async function ageSnapshots(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("choirmember_db_v1");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction("snapshots", "readwrite");
          const store = tx.objectStore("snapshots");
          const all = store.getAll();
          all.onsuccess = () => {
            for (const record of all.result) store.put({ ...record, savedAt: 0 });
          };
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      })
  );
}

async function snapshotKeys(page: Page): Promise<string[]> {
  return page.evaluate(
    () =>
      new Promise<string[]>((resolve, reject) => {
        const open = indexedDB.open("choirmember_db_v1");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const keys = db.transaction("snapshots").objectStore("snapshots").getAllKeys();
          keys.onsuccess = () => {
            db.close();
            resolve(keys.result.map(String));
          };
        };
      })
  );
}

const searchBox = (page: Page) => page.locator("input").first();

test.describe("swr cache: reads", () => {
  test("UC-02: first access shows the skeleton only, then the list, with no alert", async ({ page }) => {
    const api = createApi({ readDelayMs: 600 });
    await mockApi(page, api);
    await page.goto("/repertorio");

    await expect(page.getByTestId("list-skeleton")).toBeVisible();
    await expect(page.getByText("e2e Aleluia")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("list-skeleton")).toHaveCount(0);
    await expect(page.getByTestId("updated-alert")).toHaveCount(0);
  });

  test("UC-01: opens with the cache, shows the bar, keeps working, and swaps in place with the alert", async ({ page }) => {
    const api = createApi();
    await mockApi(page, api);
    await page.goto("/repertorio");
    await expect(page.getByText("e2e Aleluia")).toBeVisible({ timeout: 15_000 });

    await ageSnapshots(page);
    api.songs = [song("e2e-a", "e2e Aleluia Novo"), song("e2e-b", "e2e Bendito")];
    api.readDelayMs = 1500;
    await page.reload();

    // Cache first: the old title is there, with no skeleton, while the bar runs.
    await expect(page.getByText("e2e Aleluia", { exact: true })).toBeVisible();
    await expect(page.getByTestId("list-skeleton")).toHaveCount(0);
    await expect(page.getByRole("progressbar", { name: "Atualizando…" })).toBeVisible();

    // The screen is not blocked: the search works while the bar is visible.
    await searchBox(page).fill("zzz");
    await expect(page.getByText("e2e Aleluia", { exact: true })).toHaveCount(0);
    await searchBox(page).fill("");
    await expect(page.getByText("e2e Aleluia", { exact: true })).toBeVisible();

    // The network answer replaces the list in place.
    await expect(page.getByText("e2e Aleluia Novo")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("e2e Bendito")).toBeVisible();
    await expect(page.getByRole("progressbar")).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "Tela atualizada" })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Tela atualizada" })).toHaveCount(0, { timeout: 6_000 });
  });

  test("UC-01: a fresh cache (under 30 s) makes no request", async ({ page }) => {
    const api = createApi();
    await mockApi(page, api);
    await page.goto("/repertorio");
    await expect(page.getByText("e2e Aleluia")).toBeVisible({ timeout: 15_000 });

    api.requests.length = 0;
    await page.reload();
    await expect(page.getByText("e2e Aleluia")).toBeVisible();
    await page.waitForTimeout(400);
    expect(api.requests.filter((r) => r === "GET /api/songs" || r === "GET /api/presentations")).toEqual([]);
  });

  test("UC-03: a song removed on the server leaves the screen", async ({ page }) => {
    const api = createApi({ songs: [song("e2e-a", "e2e Aleluia"), song("e2e-b", "e2e Bendito")] });
    await mockApi(page, api);
    await page.goto("/repertorio");
    await expect(page.getByText("e2e Bendito")).toBeVisible({ timeout: 15_000 });

    await ageSnapshots(page);
    api.songs = [song("e2e-a", "e2e Aleluia")];
    await page.reload();
    await expect(page.getByText("e2e Bendito")).toHaveCount(0, { timeout: 15_000 });
    await expect(page.getByText("e2e Aleluia")).toBeVisible();
  });

  test("UC-04: a network failure keeps the cached list and shows no error", async ({ page }) => {
    const api = createApi();
    await mockApi(page, api);
    await page.goto("/repertorio");
    await expect(page.getByText("e2e Aleluia")).toBeVisible({ timeout: 15_000 });

    await ageSnapshots(page);
    api.readStatus = 500;
    await page.reload();
    await expect(page.getByText("e2e Aleluia")).toBeVisible();
    await expect(page.getByRole("progressbar")).toHaveCount(0, { timeout: 10_000 });
    await expect(page.getByTestId("list-error-state")).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "Tela atualizada" })).toHaveCount(0);
  });

  test("UC-04: without a cache a failure shows the error state, and retry loads the list", async ({ page }) => {
    const api = createApi({ readStatus: 500 });
    await mockApi(page, api);
    await page.goto("/repertorio");
    await expect(page.getByTestId("list-error-state")).toBeVisible({ timeout: 15_000 });

    api.readStatus = 200;
    await page.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(page.getByText("e2e Aleluia")).toBeVisible({ timeout: 15_000 });
  });

  test("UC-04: with the connection lost, a cache still opens the list", async ({ page }) => {
    const api = createApi();
    await mockApi(page, api);
    await page.goto("/repertorio");
    await expect(page.getByText("e2e Aleluia")).toBeVisible({ timeout: 15_000 });

    await ageSnapshots(page);
    api.readAbort = true;
    await page.reload();
    await expect(page.getByText("e2e Aleluia")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("progressbar")).toHaveCount(0, { timeout: 10_000 });
    await expect(page.getByTestId("list-error-state")).toHaveCount(0);
  });
});

test.describe("swr cache: writes (UC-05)", () => {
  test("a saved notice shows at once, with no GET after the POST", async ({ page }) => {
    const api = createApi({ role: "conductor" });
    await mockApi(page, api);
    await page.goto("/recados");
    await expect(page.getByTestId("notices-list")).toContainText("e2e Ensaio quinta", { timeout: 15_000 });

    api.requests.length = 0;
    await page.getByTestId("notice-textarea").fill("e2e Aviso novo");
    await page.getByTestId("notice-submit").click();

    await expect(page.getByTestId("notices-list")).toContainText("e2e Aviso novo");
    const afterPost = api.requests.slice(api.requests.indexOf("POST /api/notices") + 1);
    expect(api.requests).toContain("POST /api/notices");
    expect(afterPost.filter((r) => r === "GET /api/notices")).toEqual([]);

    // The snapshot on the device already has the new notice: a reload shows it before any answer.
    api.readDelayMs = 3000;
    await page.reload();
    await expect(page.getByTestId("notices-list")).toContainText("e2e Aviso novo");
  });
});

test.describe("swr cache: session and legacy cache (UC-06, UC-07)", () => {
  test("UC-06: logout keeps the snapshots on the device", async ({ page }) => {
    const api = createApi({ role: "conductor" });
    await mockApi(page, api);
    await page.goto("/repertorio");
    await expect(page.getByText("e2e Aleluia")).toBeVisible({ timeout: 15_000 });
    const before = await snapshotKeys(page);
    expect(before.length).toBeGreaterThan(0);

    await page.getByTestId("avatar-menu-button").click();
    await page.getByTestId("logout-button").click();
    await page.waitForURL("**/entrar**");

    expect(await snapshotKeys(page)).toEqual(expect.arrayContaining(before));
  });

  test("UC-06: the chorister view and the conductor view use different snapshots", async ({ page }) => {
    const api = createApi({ role: "conductor" });
    await mockApi(page, api);
    await page.goto("/biblioteca");
    await expect(page.getByText("e2e Aleluia")).toBeVisible({ timeout: 15_000 });
    expect((await snapshotKeys(page)).some((key) => key.startsWith("conductor:songs"))).toBe(true);
    expect((await snapshotKeys(page)).some((key) => key.startsWith("chorister:"))).toBe(false);
  });

  test("UC-07: the old localStorage cache is removed at start, and other keys stay", async ({ page }) => {
    const api = createApi();
    await mockApi(page, api);
    await page.addInitScript(() => {
      if (sessionStorage.getItem("e2e-seeded")) return;
      sessionStorage.setItem("e2e-seeded", "1");
      localStorage.setItem("choirmember_v3_cache_songs", "[]");
      localStorage.setItem("choirmember_v3_cache_choir", "{}");
      localStorage.setItem("choirmember_locale", "pt-BR");
    });
    await page.goto("/repertorio");
    await expect(page.getByText("e2e Aleluia")).toBeVisible({ timeout: 15_000 });

    const remaining = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("choirmember_v3_cache_")));
    expect(remaining).toEqual([]);
    expect(await page.evaluate(() => localStorage.getItem("choirmember_locale"))).toBe("pt-BR");
  });

  test("UC-07: the local database is at version 2 (snapshots store) and works", async ({ page }) => {
    const api = createApi();
    await mockApi(page, api);
    await page.goto("/config.json").catch(() => undefined);
    await page.goto("/repertorio");
    await expect(page.getByText("e2e Aleluia")).toBeVisible({ timeout: 15_000 });
    const version = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const open = indexedDB.open("choirmember_db_v1");
          open.onsuccess = () => {
            const value = open.result.version;
            open.result.close();
            resolve(value);
          };
        })
    );
    expect(version).toBeGreaterThanOrEqual(2);
  });
});
