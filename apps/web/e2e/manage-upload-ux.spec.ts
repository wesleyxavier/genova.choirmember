import { expect, test } from "@playwright/test";

test.describe("Manage Upload UX & Storage Folder Picker", () => {
  test("lists storage folders with quick-pick pills and allows direct/dropzone upload in Nova Música", async ({
    page,
  }) => {
    let listCalls = 0;
    const dynamicFolders: Array<{ name: string; path: string; size: number; isFolder: boolean }> = [
      {
        name: "Cantata de Páscoa",
        path: "/Cantata de Páscoa",
        size: 0,
        isFolder: true,
      },
      {
        name: "Culto Especial",
        path: "/Culto Especial",
        size: 0,
        isFolder: true,
      },
      {
        name: "2026",
        path: "/Cantata de Páscoa/2026",
        size: 0,
        isFolder: true,
      },
    ];

    await page.route("**/api/storage/providers", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          providers: [{ id: "dropbox", name: "Dropbox", configured: true }],
        }),
      });
    });

    await page.route("**/api/storage/list**", async (route) => {
      listCalls += 1;
      const url = new URL(route.request().url());
      const pathParam = (url.searchParams.get("path") ?? "").replace(/^\/+|\/+$/g, "");
      const entries = pathParam
        ? dynamicFolders.filter((entry) =>
            entry.path.toLowerCase().startsWith(`/${pathParam.toLowerCase()}/`)
          )
        : [
            ...dynamicFolders,
            {
              name: "partitura.pdf",
              path: "/Cantata de Páscoa/partitura.pdf",
              size: 1024,
              isFolder: false,
            },
          ];

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ entries }),
      });
    });

    await page.route("**/api/storage/folder", async (route) => {
      const payload = route.request().postDataJSON() as { provider?: string; path?: string };
      const cleanPath = (payload.path ?? "").replace(/^\/+|\/+$/g, "");
      const name = cleanPath.split("/").pop() ?? cleanPath;
      dynamicFolders.push({
        name,
        path: `/${cleanPath}`,
        size: 0,
        isFolder: true,
      });
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ path: cleanPath }),
      });
    });

    let uploadCalls = 0;
    await page.route("**/api/storage/**/upload", async (route) => {
      uploadCalls += 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true }),
      });
    });

    await page.addInitScript(() => {
      window.localStorage.setItem("choirmember.role", "conductor");
    });

    await page.goto("/gerenciar");
    await expect(page.getByRole("heading", { name: "Gerenciar Coral" })).toBeVisible();

    await page.getByRole("tab", { name: "Apresentações / Temas" }).click();
    const folderInput = page.locator("#presentation-folder-input");
    await expect(folderInput).toBeVisible();

    const folderPill = page.getByRole("button", { name: "Cantata de Páscoa" }).first();
    await expect(folderPill).toBeVisible();
    await folderPill.click();
    await expect(folderInput).toHaveValue("Cantata de Páscoa");

    const callsBeforeRefresh = listCalls;
    await page.getByRole("button", { name: "Atualizar pastas" }).first().click();
    await expect.poll(() => listCalls).toBeGreaterThan(callsBeforeRefresh);

    // Open Folder Browser Modal, navigate into subfolder, create a new folder, and select it
    await folderInput.fill("");
    await page.getByRole("button", { name: "Explorar pastas" }).first().click();
    const dialog = page.getByRole("dialog", { name: "Explorar pastas" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Dropbox")).toBeVisible();

    await dialog.getByRole("button", { name: "Cantata de Páscoa" }).click();
    await expect(dialog.getByRole("button", { name: "2026" })).toBeVisible();

    await dialog.getByPlaceholder("Nova pasta").fill("Ensaio 2026");
    await dialog.getByRole("button", { name: "Criar" }).click();
    await expect(dialog.getByRole("button", { name: "Ensaio 2026" })).toBeVisible();

    const ensaioRow = dialog.getByRole("button", { name: "Ensaio 2026" }).locator("..");
    await ensaioRow.getByRole("button", { name: "Selecionar", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(folderInput).toHaveValue("Cantata de Páscoa/Ensaio 2026");

    // Nova Música: switch to Músicas tab, folder picker, dropzone and suggestion hint are visible before saving
    await page.getByRole("tab", { name: "Músicas" }).click();
    await expect(page.getByRole("heading", { name: "Nova Música" })).toBeVisible();
    await expect(page.locator("#song-folder-input")).toBeVisible();
    await expect(page.getByTestId("song-dropzone")).toBeVisible();
    await expect(
      page.getByText(/Sugestão: envie ao menos a partitura em PDF/i)
    ).toBeVisible();
    await expect(page.getByText("Nenhum arquivo enviado ainda.")).toBeVisible();

    // Upload multiple files (2 PDFs + 1 audio) via dropzone while song is still unsaved and title is empty
    await page.getByTestId("song-dropzone-input").setInputFiles([
      {
        name: "Hino Novo.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4 fake pdf 1"),
      },
      {
        name: "Hino Novo Partitura.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4 fake pdf 2"),
      },
      {
        name: "Hino Novo Soprano.mp3",
        mimeType: "audio/mpeg",
        buffer: Buffer.from("fake mp3"),
      },
    ]);

    // Files are queued in Nova Música until Salvar is clicked
    expect(uploadCalls).toBe(0);
    await expect(page.locator("#song-title-input")).toHaveValue("Hino Novo");
    await expect(page.getByTestId("queued-file-0")).toBeVisible();
    await expect(page.getByTestId("queued-file-1")).toBeVisible();
    await expect(page.getByTestId("queued-file-2")).toBeVisible();
    await expect(page.getByText(/Hino Novo\.pdf/)).toBeVisible();
    await expect(page.getByText(/Hino Novo Partitura\.pdf/)).toBeVisible();
    await expect(page.getByText(/Hino Novo Soprano\.mp3/)).toBeVisible();

    // Click song Salvar button to save song and upload queued files
    await page.getByRole("button", { name: "Salvar" }).first().click();
    await expect.poll(() => uploadCalls).toBe(3);
    await expect(page.getByText("Música salva com sucesso.")).toBeVisible();
  });
});
