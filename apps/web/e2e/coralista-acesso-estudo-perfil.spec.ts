import { expect, test } from "@playwright/test";

test.describe("Agrupamento A — Coralista: Acesso, Estudo e Perfil", () => {
  test("UC-04: Primeiro acesso com validação de código, escolha de naipe e redirecionamento", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/acesso");

    await expect(page.getByRole("heading", { name: "Coral Jardim Alvorada" })).toBeVisible();

    const inputCodigo = page.getByLabel("Código do coral");
    await inputCodigo.fill("ERRADO");
    await page.getByRole("button", { name: /Bora estudar/i }).click();

    await expect(page.getByText(/Código do coral incorreto/i)).toBeVisible();
    await expect(inputCodigo).toHaveValue("ERRADO");

    await inputCodigo.fill(" alvorada ");
    await page.getByRole("button", { name: "Tenor", exact: true }).click();
    await page.getByRole("button", { name: /Bora estudar/i }).click();

    await expect(page).toHaveURL(/\/repertorio$/);
    const naipeSalvo = await page.evaluate(() => window.localStorage.getItem("choirmember_naipe_padrao"));
    expect(naipeSalvo).toBe("Tenor");
  });

  test("UC-05: Estudo da música com player, velocidade, trecho A–B e música inexistente", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/repertorio");

    await expect(page.getByText("Aleluia, Louvemos ao Senhor")).toBeVisible();
    await page.getByText("Aleluia, Louvemos ao Senhor").first().click();

    await expect(page).toHaveURL(/\/estudo\/.+/);
    await expect(page.getByRole("heading", { name: "Aleluia, Louvemos ao Senhor" })).toBeVisible();

    const btnVelocidade = page.getByRole("button", { name: "Velocidade de reprodução" });
    await expect(btnVelocidade).toHaveText("1x");
    await btnVelocidade.click();
    await expect(btnVelocidade).toHaveText("0,75x");
    await btnVelocidade.click();
    await expect(btnVelocidade).toHaveText("1,25x");

    await page.getByRole("button", { name: "Tocar", exact: true }).click();
    await expect(page.getByRole("button", { name: "Pausar", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Pausar", exact: true }).click();

    const btnAB = page.getByRole("button", { name: /A–B/i });
    await btnAB.click();
    await expect(page.getByText(/Trecho A–B:/i)).toBeVisible();

    await page.goto("/estudo/musica-inexistente-999");
    await expect(page.getByText("Esta música não está mais disponível")).toBeVisible();
  });

  test("UC-06: Perfil do coralista com troca de naipe, modo desafio e saída para /acesso", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/perfil");

    await expect(page.getByRole("heading", { name: "Meu perfil" })).toBeVisible();
    await page.getByRole("button", { name: "Contralto", exact: true }).click();
    await expect(page.getByText("Naipe padrão alterado para Contralto")).toBeVisible();

    const btnDesafio = page.getByRole("button", { name: /Modo desafio|Ativar|Desativar/i }).first();
    if (await btnDesafio.isVisible()) {
      await btnDesafio.click();
    }

    await page.reload();
    const naipe = await page.evaluate(() => window.localStorage.getItem("choirmember_naipe_padrao"));
    expect(naipe).toBe("Contralto");

    const btnSair = page.getByRole("button", { name: /Trocar código|Sair/i });
    await btnSair.click();
    await expect(page).toHaveURL(/\/acesso$/);
  });
});
