import { defineConfig, devices } from "@playwright/test";

const port = process.env.PLAYWRIGHT_PORT ?? "3001";
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  use: {
    baseURL,
    trace: "on-first-retry",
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
  webServer: {
    command: `npm run dev -- --port ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.PLAYWRIGHT_PORT,
    timeout: 120_000,
    env: {
      MONGODB_URI:
        process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/choirmember_e2e",
      REGENTE_PIN: process.env.REGENTE_PIN ?? "123456",
      SESSION_SECRET:
        process.env.SESSION_SECRET ??
        "test-session-secret-with-at-least-32-chars",
      STORAGE_DRIVER: process.env.STORAGE_DRIVER ?? "local",
    },
  },
});
