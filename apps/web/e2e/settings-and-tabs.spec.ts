import { expect, test } from "@playwright/test";

test.describe("Consistent Header, Global Settings & Manage Tabs", () => {
  test("keeps fixed choir identity in header and shows Settings nav for conductor across all screens", async ({
    page,
  }) => {
    await page.route("**/api/storage/providers", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          providers: [
            { id: "dropbox", name: "Dropbox", configured: true },
            { id: "google-drive", name: "Google Drive", configured: false },
          ],
        }),
      });
    });

    for (const routePath of ["/", "/repertorio", "/gerenciar", "/configuracoes"]) {
      await page.goto(routePath);
      const header = page.locator("header");
      await expect(header.getByText("Coral Jardim Alvorada")).toBeVisible();
      await expect(header.getByText("Painel do Regente")).toBeVisible();
      await expect(header.getByText("Bem-vindo, Maestro!")).toBeVisible();
      await expect(header.getByRole("link", { name: "Configurações" })).toBeVisible();
    }
  });

  test("configures global storage provider on /configuracoes and uses it across /gerenciar tabs", async ({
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

    await page.goto("/configuracoes");
    await expect(page.getByRole("heading", { name: "Configurações" })).toBeVisible();

    const dropboxCard = page.getByTestId("provider-card-dropbox");
    const driveCard = page.getByTestId("provider-card-google-drive");
    await expect(dropboxCard.getByText("Configurado")).toBeVisible();
    await expect(driveCard.getByText("Configurado")).toBeVisible();

    await driveCard.getByRole("button", { name: "Usar este provedor" }).click();
    await expect(driveCard.getByText("Ativo")).toBeVisible();
    await expect(page.getByText("Provedor de armazenamento atualizado.")).toBeVisible();

    await page.goto("/gerenciar");
    await expect(page.getByRole("heading", { name: "Gerenciar Coral" })).toBeVisible();

    const tabSongs = page.getByRole("tab", { name: "Músicas" });
    const tabImport = page.getByRole("tab", { name: "Importar Pasta" });
    const tabPresentations = page.getByRole("tab", { name: "Apresentações / Temas" });

    await expect(tabSongs).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("heading", { name: "Nova Música" })).toBeVisible();

    await tabImport.click();
    await expect(tabImport).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("button", { name: "Selecionar pasta" })).toBeVisible();

    await tabPresentations.click();
    await expect(tabPresentations).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText(/Armazenamento global ativo:\s*Google Drive/)).toBeVisible();
    await expect(page.getByLabel("Provedor de armazenamento")).toHaveCount(0);

    await page.getByRole("button", { name: "+ Puxar / Nova música" }).click();
    await expect(tabSongs).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("heading", { name: "Nova Música" })).toBeVisible();
  });
});
