import { defineConfig, devices } from "@playwright/test";

// E2E against the running Docker stack (docker/compose.app.yml), no dev server.
// Run: npx playwright test -c playwright.docker.config.ts
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3001";

// Seed/reset target for the specs: the stack's own MongoDB (compose.e2e.yml), never the host's.
process.env.MONGODB_URI ??= "mongodb://127.0.0.1:27018/choirmember_e2e";

export default defineConfig({
  testDir: process.env.E2E_TEST_DIR ?? "./e2e-docker",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    serviceWorkers: "block",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    {
      name: "mobile-chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 } },
    },
  ],
});
