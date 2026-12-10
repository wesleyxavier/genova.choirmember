import { expect, test } from "@playwright/test";

test.describe("Etapa 1 — Início, Repertório e Gerenciar (Desktop + Mobile)", () => {
  test("UC-01: Início Regente com menus futuros desabilitados e screenshot", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Bem-vindo, Maestro!" })).toBeVisible();
    await expect(page.getByText("Seu coral")).toBeVisible();
    await expect(page.getByText("Precisa de atenção")).toBeVisible();
    await expect(page.getByRole("button", { name: "Treinar", exact: true }).first()).toBeDisabled();
    await expect(page.getByRole("button", { name: "Desafios", exact: true }).first()).toBeDisabled();
    await page.screenshot({ path: "test-results/screenshots/inicio-regente-desktop.png", fullPage: true });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: "test-results/screenshots/inicio-regente-mobile.png", fullPage: true });
  });

  test("UC-02: Repertório com busca sem acento, apresentações atual/passado e link Drive", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/repertorio");

    await expect(page.getByRole("heading", { name: "Repertório" })).toBeVisible();
    await expect(page.getByText("Aleluia, Louvemos ao Senhor")).toBeVisible();
    await page.screenshot({ path: "test-results/screenshots/repertorio-desktop.png", fullPage: true });

    await page.getByRole("button", { name: /Natal/i }).click();
    await expect(page.getByRole("link", { name: /Google Drive/i })).toBeVisible();

    const busca = page.getByLabel("Buscar música");
    await busca.fill("cancao");
    await expect(page.getByText("Canção da Alvorada")).toBeVisible();

    await busca.fill("naoexiste999");
    await expect(page.getByText("Nenhuma música encontrada")).toBeVisible();
    await page.getByRole("button", { name: "Limpar busca" }).last().click();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: "test-results/screenshots/repertorio-mobile.png", fullPage: true });
  });

  test("UC-03: Gerenciar Repertório CRUD no IndexedDB e exclusão permanente sem Lixeira", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/gerenciar");

    await expect(page.getByRole("heading", { name: "Editar música" })).toBeVisible();
    await page.screenshot({ path: "test-results/screenshots/gerenciar-desktop.png", fullPage: true });

    await page.getByRole("button", { name: /Nova música/i }).click();
    await page.getByLabel("Título *").fill("Hino de Teste E2E");
    await page.getByRole("button", { name: /Salvar alterações/i }).click();
    await expect(page.getByText("Hino de Teste E2E").first()).toBeVisible();

    await page.getByRole("button", { name: "Excluir" }).click();
    await page.getByRole("button", { name: "Confirmar exclusão" }).click();
    await expect(page.getByText("Música excluída permanentemente")).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: "test-results/screenshots/gerenciar-mobile.png", fullPage: true });
  });
});
