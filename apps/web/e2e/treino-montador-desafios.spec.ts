import { expect, test } from "@playwright/test";

test.describe("Agrupamento C — Montador de Treino, Treino de Afinação e Desafios", () => {
  test("UC-09: App Montador de Treino — mapear MP3, comparar, validar e publicar pacote", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/montador");

    await expect(page.getByRole("heading", { name: "Montador de Treino" })).toBeVisible();

    await page.getByRole("button", { name: /Mapear MP3/i }).click();
    await expect(page.getByText(/MP3 mapeado/i)).toBeVisible();

    await page.getByRole("button", { name: /Comparar com partitura oficial/i }).click();
    await expect(page.getByText(/Aderência:/i)).toBeVisible();

    await page.getByRole("button", { name: /Validar/i }).click();
    await page.getByRole("button", { name: /Publicar treino/i }).click();
    await expect(page.getByText("Treino publicado para o coral")).toBeVisible();
  });

  test("UC-10: Tela de Treino de Afinação — calibração, piano roll e voz sincronizada no tom", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/treinar");

    await expect(page.getByText(/Treino ·/i)).toBeVisible();

    // Abrir calibração e salvar
    await page.getByRole("button", { name: /Calibrar/i }).click();
    await expect(page.getByRole("heading", { name: "Calibrar latência" })).toBeVisible();
    await page.getByRole("button", { name: /Salvar calibração/i }).click();

    // Iniciar treino em modo simulador de voz
    const btnIniciar = page.getByRole("button", { name: "Iniciar treino", exact: true });
    await btnIniciar.click();
    await expect(page.getByText(/\+2c/)).toBeVisible({ timeout: 5000 });

    await page.getByRole("button", { name: /Pausar/i }).click();
  });

  test("UC-11: Repertório em trilha e Conquistas (/desafios)", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/desafios");

    await expect(page.getByRole("heading", { name: "Desafios" })).toBeVisible();
    await expect(page.getByTestId("xp-total")).toBeVisible();

    const btnAceitar = page.getByRole("button", { name: "Aceitar desafio" });
    if (await btnAceitar.isVisible()) {
      await btnAceitar.click();
    }

    await expect(page.getByRole("link", { name: /Treinar afinação/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Ouvir áudio e ler PDF/i })).toBeVisible();

    await page.getByRole("button", { name: "Conquistas" }).click();
    await expect(page.getByText(/Primeira nota/i)).toBeVisible();
  });
});
