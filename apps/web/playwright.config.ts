import { defineConfig, devices } from "@playwright/test";

// Set by e2e/support/run-e2e.mjs: each worker gets its own server and database.
const mongoHost = process.env.E2E_MONGO_HOST;
const parallelIndex = Number(process.env.TEST_PARALLEL_INDEX ?? 0);

if (mongoHost) {
  const database = `choirmember_e2e_w${parallelIndex}`;
  process.env.MONGODB_URI = `mongodb://${mongoHost}/${database}?directConnection=true`;
  process.env.MONGODB_DB_NAME = database;
}

const port = mongoHost
  ? String(Number(process.env.E2E_BASE_PORT) + parallelIndex)
  : (process.env.PLAYWRIGHT_PORT ?? "3001");
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: mongoHost ? Number(process.env.E2E_WORKERS) : 1,
  retries: 0,
  use: {
    baseURL,
    trace: "on-first-retry",
    // A production build registers the service worker, which bypasses page.route().
    // Tests that need it opt in with test.use({ serviceWorkers: "allow" }).
    serviceWorkers: mongoHost ? "block" : "allow",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "mobile-chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
      },
    },
  ],
  webServer: mongoHost ? undefined : {
    command: `npm run dev -- --port ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.PLAYWRIGHT_PORT,
    timeout: 120_000,
    env: {
      MONGODB_URI:
        process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/choirmember_e2e",
      REGENTE_EMAIL: process.env.REGENTE_EMAIL ?? "regente@teste.local",
      REGENTE_PIN: process.env.REGENTE_PIN ?? "123456",
      SESSION_SECRET:
        process.env.SESSION_SECRET ??
        "test-session-secret-with-at-least-32-chars",
      STORAGE_DRIVER: process.env.STORAGE_DRIVER ?? "local",
    },
  },
});
