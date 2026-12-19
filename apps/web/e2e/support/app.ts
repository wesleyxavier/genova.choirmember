import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { MongoClient, type Db } from "mongodb";

// The specs seed and reset this database directly. It is the Docker stack's own MongoDB
// (docker/compose.e2e.yml, loopback 27018), never a MongoDB running on the host.
export const MONGODB_URI =
  process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27018/choirmember_e2e";
const BASE_ORIGIN = process.env.E2E_BASE_URL ?? "http://localhost:3001";
export const REGENTE_EMAIL =
  process.env.REGENTE_EMAIL ?? "regente@teste.local";
export const REGENTE_PIN = process.env.REGENTE_PIN ?? "123456";
export const CHOIR_ID = "default";
/** Outside test-results/, which Playwright wipes on every run. */
export const SCREENSHOT_DIR = "e2e-screenshots";

const APP_COLLECTIONS = [
  "choirs",
  "songs",
  "presentations",
  "notices",
  "importJobs",
  "driveConnections",
  "rateLimits",
  "fs.files",
  "fs.chunks",
];

export async function connectTestDb(): Promise<{ client: MongoClient; db: Db }> {
  if (/:27017(\/|\?|$)/.test(MONGODB_URI)) {
    throw new Error("Refusing to run e2e tests against port 27017 (host MongoDB)");
  }
  const client = new MongoClient(MONGODB_URI);
  await client.connect();
  const db = client.db(process.env.MONGODB_DB_NAME || undefined);
  if (db.databaseName === "choirmember") {
    await client.close();
    throw new Error("Refusing to run e2e tests against the 'choirmember' database");
  }
  return { client, db };
}

export async function resetTestDb(db: Db): Promise<void> {
  await Promise.all(APP_COLLECTIONS.map((name) => db.collection(name).deleteMany({})));
  const now = new Date().toISOString();
  await db.collection("choirs").insertOne({
    id: CHOIR_ID,
    choirId: CHOIR_ID,
    name: "Coral Jardim Alvorada",
    church: "IPB Jardim Alvorada",
    slug: CHOIR_ID,
    regenteName: "Carlos",
    conductorNote: null,
    voices: [
      { id: "v-s", name: "Soprano", abbr: "S", aliases: ["soprano"], order: 1, active: true },
      { id: "v-c", name: "Contralto", abbr: "C", aliases: ["contralto"], order: 2, active: true },
      { id: "v-t", name: "Tenor", abbr: "T", aliases: ["tenor"], order: 3, active: true },
      { id: "v-b", name: "Baixo", abbr: "B", aliases: ["baixo"], order: 4, active: true },
    ],
    createdAt: now,
    updatedAt: now,
  });
}

export async function loginAsConductor(page: Page, targetPath = "/biblioteca"): Promise<void> {
  await page.goto(targetPath);
  if (new URL(page.url()).pathname === "/entrar") {
    await page.getByTestId("login-email").fill(REGENTE_EMAIL);
    await page.getByTestId("pin-input").fill(REGENTE_PIN);
    await page.getByTestId("pin-submit").click();
    await page.waitForURL((url) => url.pathname !== "/entrar", { timeout: 30_000 });
  }
  if (new URL(page.url()).pathname !== targetPath) {
    await page.goto(targetPath);
  }
}

export async function loginInChoristerMode(page: Page, targetPath = "/"): Promise<void> {
  // The Axum API requires client_mode + device_id and a valid Origin on POST.
  const headers = { Origin: BASE_ORIGIN };
  const loginRes = await page.request.post("/api/auth/login", {
    data: {
      email: REGENTE_EMAIL,
      pin: REGENTE_PIN,
      client_mode: "web",
      device_id: randomUUID(),
    },
    headers,
  });
  expect(loginRes.ok()).toBe(true);
  const modeRes = await page.request.post("/api/auth/mode", {
    data: { mode: "chorister" },
    headers,
  });
  expect(modeRes.ok()).toBe(true);
  await page.goto(targetPath);
}

/** Creates a song through the UI and leaves the page on its detail screen. */
export async function createSongViaUi(
  page: Page,
  title: string,
  options: { withPdf?: boolean } = {}
): Promise<string> {
  await page.goto("/biblioteca/nova");
  await page.getByTestId("new-song-title").fill(title);
  if (options.withPdf) {
    await page.getByTestId("new-song-file-input").setInputFiles({
      name: "partitura.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n%test\n"),
    });
  }
  await page.getByTestId("new-song-submit").click();
  await expect(page).toHaveURL(/\/biblioteca\/(?!nova)[^/]+$/, { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: title })).toBeVisible({ timeout: 15_000 });
  return decodeURIComponent(new URL(page.url()).pathname.split("/").pop()!);
}

/**
 * The dev server compiles each route on first use, and a request that races with
 * that compilation can fail with 500. Touch the routes before a long UI journey.
 */
export async function warmUpRoutes(baseURL: string): Promise<void> {
  const pages = [
    "/", "/entrar", "/bem-vindo", "/biblioteca", "/biblioteca/nova", "/biblioteca/warmup", "/repertorio",
    "/importar", "/importar/warmup", "/importar/warmup/progresso", "/configuracoes",
    "/gerenciar", "/apresentacoes", "/recados", "/lixeira",
  ];
  const calls: Array<[string, string]> = [
    ...pages.map((path): [string, string] => ["GET", path]),
    ["GET", "/api/auth/session"], ["GET", "/api/choir"], ["GET", "/api/songs"],
    ["GET", "/api/presentations"], ["GET", "/api/notices"], ["GET", "/api/files/warmup"],
    ["POST", "/api/songs/warmup/files"], ["POST", "/api/trash/purge"],
  ];
  for (let pass = 0; pass < 2; pass++) {
    for (const [method, path] of calls) {
      await fetch(baseURL + path, { method }).catch(() => undefined);
    }
  }
}
