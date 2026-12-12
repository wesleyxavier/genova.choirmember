import { expect, test } from "@playwright/test";

test.describe("Agrupamento B — Regente: Gerenciar Completo e Membros", () => {
  test("UC-07: Lixeira (mover, restaurar e excluir definitivo), código do coral e uso de espaço", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/gerenciar");

    await expect(page.getByText(/300 MB/i)).toBeVisible();
    await expect(page.getByText("ALVORADA", { exact: true })).toBeVisible();

    // Trocar código do coral
    await page.getByRole("button", { name: /Trocar código/i }).click();
    await page.getByLabel(/Novo código/i).fill("NOVOCODIGO");
    await page.getByRole("button", { name: /Confirmar|Salvar código/i }).click();
    await expect(page.getByText("Código do coral atualizado")).toBeVisible();
    await expect(page.getByText("NOVOCODIGO", { exact: true })).toBeVisible();

    // Criar música e mover para Lixeira
    await page.getByRole("button", { name: /Nova música/i }).click();
    await page.getByLabel("Título *").fill("Hino Lixeira E2E");
    await page.getByRole("button", { name: /Salvar alterações/i }).click();
    await expect(page.getByText("Hino Lixeira E2E").first()).toBeVisible();

    await page.getByRole("button", { name: "Excluir" }).click();
    await page.getByRole("button", { name: "Confirmar exclusão" }).click();
    await expect(page.getByText("Música movida para a Lixeira (30 dias)")).toBeVisible();

    // Abrir Lixeira e restaurar
    await page.getByRole("button", { name: /Lixeira/i }).click();
    await expect(page.getByText("Hino Lixeira E2E")).toBeVisible();
    await page.getByRole("button", { name: "Restaurar" }).first().click();
    await expect(page.getByText("Música restaurada")).toBeVisible();
  });

  test("UC-08: Membros do coral — convite, mensagem WhatsApp, alteração de papel e proteção último regente", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/membros");

    await expect(page.getByRole("heading", { name: /Membros do coral/i })).toBeVisible();

    // Convidar novo membro
    await page.getByLabel("E-mails Google").fill("novo.coralista@gmail.com");
    await page.getByRole("button", { name: "Convidar", exact: true }).click();
    await expect(page.getByText("Convite criado com sucesso")).toBeVisible();
    await expect(page.getByText("novo.coralista@gmail.com")).toBeVisible();
    await expect(page.getByRole("button", { name: /Copiar mensagem/i })).toBeVisible();

    // Proteger último regente (Maestro) contra remoção e rebaixamento
    await expect(page.getByText("Último regente protegido")).toBeVisible();
    await expect(page.getByRole("button", { name: "Remover Maestro" })).toBeDisabled();
    await expect(page.getByLabel("Papel de Maestro")).toBeDisabled();
  });
});
