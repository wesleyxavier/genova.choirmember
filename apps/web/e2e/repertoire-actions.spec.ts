import { expect, test } from "@playwright/test";

test.describe("Repertoire Actions & Cloud Sync", () => {
  test("empty state shows + Mais músicas linking to /gerenciar and cloud sync imports songs", async ({
    page,
  }) => {
    await page.route("**/api/storage/providers", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          providers: [{ id: "dropbox", name: "Dropbox", configured: true }],
        }),
      });
    });

    await page.route("**/api/storage/list?provider=dropbox", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          entries: [
            {
              name: "partitura.pdf",
              path: "/Culto Cloud/Hino Sincronizado/partitura.pdf",
              size: 1024,
              isFolder: false,
            },
            {
              name: "soprano.mp3",
              path: "/Culto Cloud/Hino Sincronizado/soprano.mp3",
              size: 2048,
              isFolder: false,
            },
          ],
        }),
      });
    });

    await page.goto("/repertorio");
    await expect(page.getByRole("heading", { name: "Repertório" })).toBeVisible();

    const emptyMoreSongsLink = page.getByRole("link", { name: "+ Mais músicas" });
    await expect(emptyMoreSongsLink).toBeVisible();
    await expect(emptyMoreSongsLink).toHaveAttribute("href", "/gerenciar");

    const syncButton = page.getByRole("button", { name: "Sincronizar nuvem" });
    await expect(syncButton).toBeVisible();
    await syncButton.click();

    await expect(page.getByText("Hino Sincronizado")).toBeVisible();
    await expect(page.getByRole("link", { name: "+ Mais músicas" })).toBeVisible();
  });
});
