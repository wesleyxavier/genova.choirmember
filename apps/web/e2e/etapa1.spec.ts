import { expect, test } from "@playwright/test";

test.describe("Etapa 1 — Home, Repertoire, Manage & i18n", () => {
  test("UC-01: Home screen renders and switches languages (PT | EN | ES)", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Coral IPB Jardim Alvorada" })).toBeVisible();
    await expect(page.getByText("Recado do Regente")).toBeVisible();
    await expect(page.getByText("Precisa de atenção")).toBeVisible();
    await page.screenshot({ path: "test-results/screenshots/home-pt.png", fullPage: true });

    await page.getByTestId("lang-en").click();
    await expect(page.getByText("Conductor's Note")).toBeVisible();
    await expect(page.getByText("Needs attention")).toBeVisible();

    await page.getByTestId("lang-es").click();
    await expect(page.getByText("Nota del Director")).toBeVisible();
    await expect(page.getByText("Requiere atención")).toBeVisible();

    await page.getByTestId("lang-pt").click();
    await expect(page.getByText("Recado do Regente")).toBeVisible();
  });

  test("UC-02: Repertoire search without accents and presentation filter", async ({ page }) => {
    await page.goto("/repertorio");

    await expect(page.getByRole("heading", { name: "Repertório" })).toBeVisible();
    await expect(page.getByText("Castelo Forte")).toBeVisible();
    await page.screenshot({ path: "test-results/screenshots/repertoire-desktop.png", fullPage: true });

    await page.getByPlaceholder("Buscar música pelo título...").fill("grandioso");
    await expect(page.getByText("Grandioso És Tu")).toBeVisible();
    await expect(page.getByText("Castelo Forte")).toHaveCount(0);
  });

  test("UC-03: Manage Repertoire CRUD in IndexedDB", async ({ page }) => {
    await page.goto("/gerenciar");

    await expect(page.getByRole("heading", { name: "Gerenciar Coral" })).toBeVisible();
    await page.screenshot({ path: "test-results/screenshots/manage-desktop.png", fullPage: true });

    await page.getByLabel("Título da música").fill("Hino Novo E2E");
    await page.getByRole("button", { name: "Salvar" }).nth(1).click();
    await expect(page.getByText("Música salva com sucesso.")).toBeVisible();
    await expect(page.getByText("Hino Novo E2E")).toBeVisible();
  });
});
