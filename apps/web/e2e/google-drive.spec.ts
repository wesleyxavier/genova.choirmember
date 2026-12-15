import { expect, test } from "@playwright/test";

test.describe("Storage Provider Selection — Dropbox & Google Drive", () => {
  test("allows selecting between Dropbox and Google Drive when both are configured", async ({
    page,
  }) => {
    await page.route("**/api/storage/providers", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          providers: [
            { id: "dropbox", name: "Dropbox", configured: true },
            { id: "google-drive", name: "Google Drive", configured: true },
          ],
        }),
      });
    });

    await page.goto("/gerenciar");
    await expect(page.getByRole("heading", { name: "Gerenciar Coral" })).toBeVisible();

    const selector = page.getByLabel("Provedor de armazenamento");
    await expect(selector).toBeVisible();
    await expect(selector).toHaveValue("dropbox");

    await selector.selectOption("google-drive");
    await expect(selector).toHaveValue("google-drive");

    await page.reload();
    await expect(page.getByLabel("Provedor de armazenamento")).toHaveValue("google-drive");
  });
});
