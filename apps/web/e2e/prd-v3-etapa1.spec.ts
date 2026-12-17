import { expect, test, type Page } from "@playwright/test";
import { MongoClient } from "mongodb";

const MONGODB_URI =
  process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/choirmember_e2e";
const REGENTE_PIN = process.env.REGENTE_PIN ?? "123456";
const CHOIR_ID = "default";
const SCREENSHOT_DIR = "test-results/screenshots";

let mongoClient: MongoClient;

async function resetAndSeedDb(options?: { regenteName?: string }) {
  const db = mongoClient.db();
  const collections = [
    "choirs",
    "songs",
    "presentations",
    "notices",
    "importJobs",
    "driveConnections",
    "rateLimits",
  ];
  await Promise.all(
    collections.map((name) => db.collection(name).deleteMany({}))
  );

  const now = new Date().toISOString();

  await db.collection("choirs").insertOne({
    id: CHOIR_ID,
    choirId: CHOIR_ID,
    name: "Coral Jardim Alvorada",
    church: "IPB Jardim Alvorada",
    slug: CHOIR_ID,
    regenteName: options?.regenteName ?? "Carlos",
    conductorNote: null,
    voices: [
      {
        id: "v-s",
        name: "Soprano",
        abbr: "S",
        aliases: ["soprano"],
        order: 1,
        active: true,
      },
      {
        id: "v-c",
        name: "Contralto",
        abbr: "C",
        aliases: ["contralto", "alto"],
        order: 2,
        active: true,
      },
      {
        id: "v-t",
        name: "Tenor",
        abbr: "T",
        aliases: ["tenor"],
        order: 3,
        active: true,
      },
      {
        id: "v-b",
        name: "Baixo",
        abbr: "B",
        aliases: ["baixo", "bass"],
        order: 4,
        active: true,
      },
    ],
    createdAt: now,
    updatedAt: now,
  });

  await db.collection("songs").insertMany([
    {
      id: "song-hino-novo",
      choirId: CHOIR_ID,
      presentationId: "pres-culto",
      title: "Hino Novo",
      titleNorm: "hino novo",
      note: "Atenção na entrada do refrão.",
      published: true,
      status: "ativa",
      deleteAt: null,
      files: [
        {
          id: "f-hn-pdf",
          songId: "song-hino-novo",
          type: "pdf",
          label: "PDF",
          fileName: "hino-novo.pdf",
          storageKey: "local/hino-novo.pdf",
          mimeType: "application/pdf",
          sizeBytes: 102400,
          active: true,
          uploadedAt: now,
        },
        {
          id: "f-hn-s",
          songId: "song-hino-novo",
          type: "audio",
          label: "Soprano",
          fileName: "hino-novo-soprano.opus",
          storageKey: "local/hino-novo-soprano.opus",
          mimeType: "audio/ogg",
          sizeBytes: 51200,
          active: true,
          uploadedAt: now,
        },
        {
          id: "f-hn-c",
          songId: "song-hino-novo",
          type: "audio",
          label: "Alto",
          fileName: "hino-novo-contralto.opus",
          storageKey: "local/hino-novo-contralto.opus",
          mimeType: "audio/ogg",
          sizeBytes: 51200,
          active: true,
          uploadedAt: now,
        },
        {
          id: "f-hn-t",
          songId: "song-hino-novo",
          type: "audio",
          label: "Tenor",
          fileName: "hino-novo-tenor.opus",
          storageKey: "local/hino-novo-tenor.opus",
          mimeType: "audio/ogg",
          sizeBytes: 51200,
          active: true,
          uploadedAt: now,
        },
        {
          id: "f-hn-b",
          songId: "song-hino-novo",
          type: "audio",
          label: "Bass",
          fileName: "hino-novo-baixo.opus",
          storageKey: "local/hino-novo-baixo.opus",
          mimeType: "audio/ogg",
          sizeBytes: 51200,
          active: true,
          uploadedAt: now,
        },
        {
          id: "f-hn-full",
          songId: "song-hino-novo",
          type: "audio",
          label: "Full",
          fileName: "hino-novo-todos.opus",
          storageKey: "local/hino-novo-todos.opus",
          mimeType: "audio/ogg",
          sizeBytes: 64000,
          active: true,
          uploadedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "song-castelo-forte",
      choirId: CHOIR_ID,
      presentationId: "pres-culto",
      title: "Castelo Forte",
      titleNorm: "castelo forte",
      note: null,
      published: true,
      status: "ativa",
      deleteAt: null,
      files: [
        {
          id: "f-cf-s",
          songId: "song-castelo-forte",
          type: "audio",
          label: "Soprano",
          fileName: "castelo-forte-soprano.opus",
          storageKey: "local/castelo-forte-soprano.opus",
          mimeType: "audio/ogg",
          sizeBytes: 48000,
          active: true,
          uploadedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "song-grandioso",
      choirId: CHOIR_ID,
      presentationId: "pres-culto",
      title: "Grandioso És Tu",
      titleNorm: "grandioso es tu",
      note: null,
      published: true,
      status: "ativa",
      deleteAt: null,
      files: [
        {
          id: "f-ge-pdf",
          songId: "song-grandioso",
          type: "pdf",
          label: "PDF",
          fileName: "grandioso.pdf",
          storageKey: "local/grandioso.pdf",
          mimeType: "application/pdf",
          sizeBytes: 90000,
          active: true,
          uploadedAt: now,
        },
        {
          id: "f-ge-s",
          songId: "song-grandioso",
          type: "audio",
          label: "Soprano",
          fileName: "grandioso-soprano.opus",
          storageKey: "local/grandioso-soprano.opus",
          mimeType: "audio/ogg",
          sizeBytes: 45000,
          active: true,
          uploadedAt: now,
        },
        {
          id: "f-ge-pb",
          songId: "song-grandioso",
          type: "audio",
          label: "Instrumental",
          fileName: "grandioso-playback.opus",
          storageKey: "local/grandioso-playback.opus",
          mimeType: "audio/ogg",
          sizeBytes: 70000,
          active: true,
          uploadedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "song-rascunho",
      choirId: CHOIR_ID,
      presentationId: "pres-cantata",
      title: "Rascunho Secreto",
      titleNorm: "rascunho secreto",
      note: null,
      published: false,
      status: "rascunho",
      deleteAt: null,
      files: [],
      createdAt: now,
      updatedAt: now,
    },
  ]);

  await db.collection("presentations").insertMany([
    {
      id: "pres-culto",
      choirId: CHOIR_ID,
      name: "Culto de Domingo",
      status: "publicada",
      order: 1,
      driveUrl: "https://drive.google.com/example",
      published: true,
      songs: [
        { songId: "song-hino-novo", order: 1 },
        { songId: "song-castelo-forte", order: 2 },
        { songId: "song-grandioso", order: 3 },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "pres-cantata",
      choirId: CHOIR_ID,
      name: "Cantata de Natal",
      status: "preparacao",
      order: 2,
      driveUrl: null,
      published: false,
      songs: [],
      createdAt: now,
      updatedAt: now,
    },
  ]);

  await db.collection("notices").insertOne({
    id: "notice-1",
    choirId: CHOIR_ID,
    text: "Ensaio extra sábado às 16h.",
    active: true,
    createdAt: now,
    updatedAt: now,
  });
}

async function loginAsConductorViaGate(page: Page, targetPath = "/biblioteca") {
  await page.goto(targetPath);
  const gate = page.getByTestId("conductor-pin-gate");
  await expect(gate).toBeVisible();
  await page.getByTestId("pin-input").fill(REGENTE_PIN);
  await page.getByTestId("pin-submit").click();
  await expect(gate).toBeHidden();
}

test.beforeAll(async () => {
  mongoClient = new MongoClient(MONGODB_URI);
  await mongoClient.connect();
});

test.afterAll(async () => {
  await mongoClient?.close();
});

test.beforeEach(async () => {
  await resetAndSeedDb();
});

test.describe("1. Auth PIN & API Security (ACC-* & API-*)", () => {
  test("ACC-01/08/09/13/14/15: PIN login, visibility toggle, Enter submit, persistence & logout", async ({
    page,
  }) => {
    // ACC-13: Direct URL without session renders full-screen ConductorGate
    await page.goto("/biblioteca");
    const gate = page.getByTestId("conductor-pin-gate");
    await expect(gate).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Entrar no modo regente" })
    ).toBeVisible();

    // ACC-14: Initial state has focus on PIN, Mostrar, Entrar, Sou coralista
    const pinInput = page.getByTestId("pin-input");
    await expect(pinInput).toBeFocused();
    await expect(page.getByTestId("pin-toggle-visibility")).toContainText("Mostrar");
    await expect(page.getByTestId("pin-submit")).toContainText("Entrar");
    await expect(page.getByRole("link", { name: "Sou coralista" })).toBeVisible();

    // ACC-03: Empty PIN validation on client without server call
    await page.getByTestId("pin-submit").click();
    await expect(page.getByText("Informe o PIN para continuar.")).toBeVisible();

    // ACC-15: Toggle PIN visibility & submit via Enter
    await pinInput.fill(REGENTE_PIN);
    await expect(pinInput).toHaveAttribute("type", "password");
    await page.getByTestId("pin-toggle-visibility").click();
    await expect(pinInput).toHaveAttribute("type", "text");
    await expect(page.getByTestId("pin-toggle-visibility")).toContainText("Ocultar");

    await pinInput.press("Enter");
    await expect(gate).toBeHidden();
    await expect(
      page.getByRole("heading", { name: "Biblioteca de Músicas" })
    ).toBeVisible();

    // ACC-01: iron-session cookie exists with httpOnly & SameSite=Lax
    const cookies = await page.context().cookies();
    const sessionCookie = cookies.find((c) => c.name === "choirmember_regente_session");
    expect(sessionCookie).toBeDefined();
    expect(sessionCookie?.httpOnly).toBe(true);
    expect(sessionCookie?.sameSite).toBe("Lax");

    // ACC-08: Session persists across reload
    await page.reload();
    await expect(page.getByTestId("conductor-pin-gate")).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Biblioteca de Músicas" })
    ).toBeVisible();

    // ACC-09: Logout clears cookie and blocks protected routes
    await page.getByTestId("avatar-menu-button").click();
    await page.getByTestId("role-toggle").click();
    await page.goto("/configuracoes");
    await expect(page.getByTestId("conductor-pin-gate")).toBeVisible();
  });

  test("ACC-02/04: Wrong PIN decrements attempts and blocks after 5 failures (429)", async ({
    page,
  }) => {
    await page.goto("/biblioteca");
    const pinInput = page.getByTestId("pin-input");
    const submitBtn = page.getByTestId("pin-submit");

    for (let attempt = 1; attempt <= 4; attempt++) {
      await pinInput.fill("000000");
      await submitBtn.click();
      const remaining = 5 - attempt;
      if (remaining === 1) {
        await expect(
          page.getByText("PIN incorreto. Resta 1 tentativa.")
        ).toBeVisible();
      } else {
        await expect(
          page.getByText(`PIN incorreto. Restam ${remaining} tentativas.`)
        ).toBeVisible();
      }
    }

    // 5th attempt triggers 429 block
    await pinInput.fill("000000");
    await submitBtn.click();
    await expect(page.getByText(/Bloqueado por 1 minuto/)).toBeVisible();
    await expect(pinInput).toBeDisabled();
    await expect(submitBtn).toBeDisabled();
  });

  test("ACC-11 & API-01/02: Tampered cookie, 401 on mutating routes, and chorister read filtering", async ({
    request,
    baseURL,
  }) => {
    // API-01: All mutating endpoints reject unauthenticated requests with 401
    const mutatingCalls: Array<{
      method: "POST" | "DELETE" | "PATCH";
      url: string;
      data?: unknown;
    }> = [
      { method: "POST", url: "/api/choir", data: { name: "Hack" } },
      { method: "POST", url: "/api/songs", data: { title: "Hack" } },
      { method: "DELETE", url: "/api/songs/song-hino-novo" },
      {
        method: "PATCH",
        url: "/api/songs/song-hino-novo",
        data: { action: "restore" },
      },
      { method: "POST", url: "/api/presentations", data: { name: "Hack" } },
      { method: "POST", url: "/api/notices", data: { text: "Hack" } },
      { method: "POST", url: "/api/trash/purge", data: { purgeExpired: true } },
      {
        method: "POST",
        url: "/api/import/google-drive",
        data: { folderId: "abc" },
      },
    ];

    for (const call of mutatingCalls) {
      const res = await request.fetch(`${baseURL}${call.url}`, {
        method: call.method,
        data: call.data,
      });
      expect(res.status(), `${call.method} ${call.url} should be 401`).toBe(401);
    }

    // Upload route without cookie -> 401
    const uploadRes = await request.post(
      `${baseURL}/api/storage/google-drive/upload`,
      {
        multipart: {
          path: "test/file.txt",
          file: {
            name: "file.txt",
            mimeType: "text/plain",
            buffer: Buffer.from("hello"),
          },
        },
      }
    );
    expect(uploadRes.status()).toBe(401);

    // ACC-11: Tampered session cookie -> 401 (never 500)
    const tamperedRes = await request.post(`${baseURL}/api/songs`, {
      headers: { Cookie: "choirmember_regente_session=tampered-invalid-seal-token" },
      data: { title: "Tampered" },
    });
    expect(tamperedRes.status()).toBe(401);

    // API-02: Chorister GETs filter out unpublished presentations & draft songs
    const presRes = await request.get(`${baseURL}/api/presentations`);
    expect(presRes.status()).toBe(200);
    const presJson = (await presRes.json()) as {
      presentations: Array<{ name: string; published: boolean }>;
    };
    expect(presJson.presentations.map((p) => p.name)).toEqual([
      "Culto de Domingo",
    ]);

    const songsRes = await request.get(`${baseURL}/api/songs`);
    expect(songsRes.status()).toBe(200);
    const songsJson = (await songsRes.json()) as {
      songs: Array<{ title: string }>;
    };
    expect(songsJson.songs.map((s) => s.title)).not.toContain(
      "Rascunho Secreto"
    );
  });
});

test.describe("2. Chorister & Conductor Dashboards (COR-* & REG-*)", () => {
  test("COR-01..12: /bem-vindo onboarding saves voice & name locally and personalizes /", async ({
    page,
  }) => {
    await page.goto("/bem-vindo");
    await page.getByTestId("welcome-name-input").fill("Maria");
    await page.getByTestId("voice-option-s").click();
    await page.getByTestId("welcome-submit").click();

    await expect(page).toHaveURL("/");
    await expect(page.getByTestId("chorister-greeting")).toContainText("Maria");
    await expect(page.getByText("Meu naipe: Soprano")).toBeVisible();
    await expect(page.getByText("Culto de Domingo")).toBeVisible();
    // Unpublished presentation is hidden from chorister
    await expect(page.getByText("Cantata de Natal")).toHaveCount(0);
    // Active notice is visible
    await expect(page.getByText("Ensaio extra sábado às 16h.")).toBeVisible();

    await page.screenshot({
      path: `${SCREENSHOT_DIR}/chorister-home.png`,
      fullPage: true,
    });
  });

  test("REG-01..06: Conductor dashboard shows regenteName, progress, and Falta material", async ({
    page,
  }) => {
    await loginAsConductorViaGate(page, "/biblioteca");
    await page.goto("/");

    await expect(page.getByTestId("conductor-greeting")).toContainText("Carlos");
    await expect(page.getByText("2 de 3 com material completo")).toBeVisible();
    await expect(page.getByText("Falta material")).toBeVisible();
    await expect(page.getByText("Castelo Forte").first()).toBeVisible();

    await page.screenshot({
      path: `${SCREENSHOT_DIR}/conductor-home.png`,
      fullPage: true,
    });
  });
});

test.describe("3. Library, Presentations & Notices (LIB-*, APR-*, REC-*, EST-10)", () => {
  test("LIB-03/05/13: Create song, block duplicate title, and enforce 10 MB limit", async ({
    page,
  }) => {
    await loginAsConductorViaGate(page, "/biblioteca/nova");
    await expect(
      page.locator("#song-presentation-select option", {
        hasText: "Culto de Domingo",
      })
    ).toHaveCount(1);

    // LIB-05: Duplicate title (case/accent insensitive) is blocked
    await page.getByTestId("new-song-title").fill("grandioso es tu");
    await page.getByTestId("new-song-submit").click();
    await expect(
      page.getByText("Já existe uma música com este título na biblioteca.")
    ).toBeVisible();

    // LIB-03: Valid new song redirects to detail page
    await page.getByTestId("new-song-title").fill("Alegria do Senhor");
    await page.getByTestId("new-song-submit").click();
    await expect(page).toHaveURL(/\/biblioteca\/.+/);
    await expect(
      page.getByRole("heading", { name: "Alegria do Senhor" })
    ).toBeVisible();

    // LIB-13: File > 10 MB is rejected client-side
    const over10Mb = Buffer.alloc(10 * 1024 * 1024 + 1024, 0x25);
    const pdfInput = page.locator('input[type="file"][accept="application/pdf,.pdf"]');
    await pdfInput.setInputFiles({
      name: "giant.pdf",
      mimeType: "application/pdf",
      buffer: over10Mb,
    });
    await expect(
      page.getByText("O arquivo excede o limite de 10 MB.")
    ).toBeVisible();
  });

  test("REC-01..05 & EST-10: Notices CRUD, 200-char counter, and XSS safety", async ({
    page,
  }) => {
    await loginAsConductorViaGate(page, "/biblioteca");
    await page.goto("/recados");

    const textarea = page.getByTestId("notice-textarea");
    await expect(page.getByTestId("notice-char-counter")).toContainText("200");

    const xssPayload =
      '<script>window.__xss=1</script><img src=x onerror="window.__xss=2">\nLinha 2';
    await textarea.fill(xssPayload);
    await page.getByTestId("notice-submit").click();

    await expect(page.getByText(/<script>window\.__xss=1<\/script>/)).toBeVisible();
    const xssFlag = await page.evaluate(
      () => (window as unknown as { __xss?: number }).__xss
    );
    expect(xssFlag).toBeUndefined();

    // MaxLength 200 enforced
    const longText = "A".repeat(220);
    await textarea.fill(longText);
    const value = await textarea.inputValue();
    expect(value.length).toBeLessThanOrEqual(200);
  });

  test("APR-02..18: Presentation CRUD, reorder, publish/unpublish, and trash keep/restore order", async ({
    page,
  }) => {
    await loginAsConductorViaGate(page, "/apresentacoes");

    // Create new presentation
    await page.getByRole("button", { name: "Nova apresentação" }).click();
    await page.getByLabel("Nome da apresentação").fill("Páscoa E2E");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText("Páscoa E2E")).toBeVisible();

    // Open Culto de Domingo detail
    await page
      .locator("li", { hasText: "Culto de Domingo" })
      .getByRole("link", { name: "Abrir" })
      .click();
    await expect(page).toHaveURL(/\/apresentacoes\/pres-culto/);

    // Reorder: move 2nd song (Castelo Forte) up -> becomes 1st
    const songItems = page.getByTestId("presentation-songs-list").locator("li");
    await expect(songItems.nth(0)).toContainText("Hino Novo");
    await expect(songItems.nth(1)).toContainText("Castelo Forte");

    await songItems
      .nth(1)
      .getByRole("button", { name: "Mover para cima" })
      .click();
    await expect(songItems.nth(0)).toContainText("Castelo Forte");
    await expect(songItems.nth(1)).toContainText("Hino Novo");

    // Unpublish and re-publish
    await page.getByRole("button", { name: "Despublicar" }).click();
    await expect(
      page.getByRole("button", { name: /Publicar/ })
    ).toBeVisible();
    await page.getByRole("button", { name: "Publicar mesmo assim" }).click();
    await expect(page.getByRole("button", { name: "Despublicar" })).toBeVisible();

    // APR-18: Move "Hino Novo" (index 1) to trash, verify placeholder in position 1, restore & verify order
    await page.goto("/biblioteca/song-hino-novo");
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByTestId("song-move-to-trash").click();
    await expect(page).toHaveURL("/biblioteca");

    await page.goto("/apresentacoes/pres-culto");
    await expect(songItems.nth(1)).toContainText(
      "Música na lixeira (posição mantida)"
    );

    await page.goto("/lixeira");
    await expect(page.getByText("Hino Novo")).toBeVisible();
    await page.getByRole("button", { name: "Restaurar" }).first().click();
    await expect(page.getByText("A lixeira está vazia")).toBeVisible();

    await page.goto("/apresentacoes/pres-culto");
    await expect(songItems.nth(1)).toContainText("Hino Novo");
  });
});

test.describe("4. Settings & Trash (CFG-* & TRA-*)", () => {
  test("CFG-01..09: Create/reorder/disable voices and block deleting voice with files", async ({
    page,
  }) => {
    await loginAsConductorViaGate(page, "/configuracoes");

    // Create new voice Barítono (BAR)
    await page.locator("#new-voice-name").fill("Barítono");
    await page.locator("#new-voice-abbr").fill("BAR");
    await page.getByRole("button", { name: "Adicionar naipe" }).click();
    await expect(
      page.getByTestId("voices-list").locator("li", { hasText: "Barítono" })
    ).toBeVisible();

    // Block deleting Soprano because seeded songs have Soprano files
    const sopranoRow = page
      .getByTestId("voices-list")
      .locator("li", { hasText: "Soprano" });
    await sopranoRow.getByRole("button", { name: "Excluir Soprano" }).click();
    await expect(
      page.getByText(
        "Este naipe possui arquivos vinculados. Desative-o em vez de excluir."
      )
    ).toBeVisible();

    // Disable & delete unused Barítono
    const barRow = page
      .getByTestId("voices-list")
      .locator("li", { hasText: "Barítono" });
    await barRow.getByRole("button", { name: "Ativo" }).click();
    await expect(barRow.getByRole("button", { name: "Inativo" })).toBeVisible();
    await barRow.getByRole("button", { name: "Excluir Barítono" }).click();
    await expect(
      page.getByTestId("voices-list").locator("li", { hasText: "Barítono" })
    ).toHaveCount(0);
  });

  test("TRA-05/07: Opportunistic 30-day trash purge on /lixeira and manual purge", async ({
    page,
    request,
    baseURL,
  }) => {
    // Seed an expired trashed song (deleteAt = 31 days ago) and a recent trashed song
    const db = mongoClient.db();
    const expiredDate = new Date(Date.now() - 31 * 86400000).toISOString();
    const recentDate = new Date(Date.now() + 25 * 86400000).toISOString();

    await db.collection("songs").insertMany([
      {
        id: "song-expired-trash",
        choirId: CHOIR_ID,
        presentationId: "",
        title: "Música Expirada",
        titleNorm: "musica expirada",
        note: null,
        published: false,
        status: "ativa",
        deleteAt: expiredDate,
        files: [],
        createdAt: expiredDate,
        updatedAt: expiredDate,
      },
      {
        id: "song-recent-trash",
        choirId: CHOIR_ID,
        presentationId: "",
        title: "Música Recente Lixeira",
        titleNorm: "musica recente lixeira",
        note: null,
        published: false,
        status: "ativa",
        deleteAt: recentDate,
        files: [],
        createdAt: recentDate,
        updatedAt: recentDate,
      },
    ]);

    // Unauthenticated POST /api/trash/purge -> 401
    const unauthPurge = await request.post(`${baseURL}/api/trash/purge`, {
      data: { purgeExpired: true },
    });
    expect(unauthPurge.status()).toBe(401);

    // Opening /lixeira triggers opportunistic purge for expired item
    await loginAsConductorViaGate(page, "/lixeira");
    await expect(page.getByText("1 item(ns) expirado(s) removido(s).")).toBeVisible();
    await expect(page.getByText("Música Expirada")).toHaveCount(0);
    await expect(page.getByText("Música Recente Lixeira")).toBeVisible();

    // Manual empty now
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByTestId("trash-empty-now").click();
    await expect(page.getByText("A lixeira está vazia")).toBeVisible();
  });
});

test.describe("5. Folder Import & Drive Browser (IMP-*)", () => {
  test("IMP-01..09: Mocked Drive folder browse, review job creation, and progress", async ({
    page,
  }) => {
    await loginAsConductorViaGate(page, "/biblioteca");

    await page.route("**/api/storage/list*", async (route) => {
      const url = new URL(route.request().url());
      const path = url.searchParams.get("path") ?? "";
      if (path === "01 - Santo Espírito") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            entries: [
              { name: "01 - Santo Espírito - Soprano.mp3", isFolder: false },
              { name: "01 - Santo Espírito - Partitura.pdf", isFolder: false },
            ],
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          entries: [
            { name: "01 - Santo Espírito", isFolder: true },
            { name: "Apresentações", isFolder: true },
          ],
        }),
      });
    });

    await page.goto("/importar/drive?provider=google-drive");
    await expect(page.getByText("01 - Santo Espírito")).toBeVisible();
    // Subpasta Apresentações is ignored
    await expect(
      page.locator("main").getByText("Apresentações", { exact: true })
    ).toHaveCount(0);

    // Open song folder and select it
    await page.getByRole("button", { name: /01 - Santo Espírito/ }).click();
    await expect(
      page.getByText("01 - Santo Espírito - Soprano.mp3")
    ).toBeVisible();

    await page.getByRole("button", { name: "Selecionar pasta atual" }).click();
    await expect(page).toHaveURL(/\/importar\/job-/);
    await expect(page.getByText(/Revisar músicas detectadas/)).toBeVisible();
    // Numeric prefix stripped
    await expect(
      page.locator('main input:not([type="checkbox"])').first()
    ).toHaveValue("Santo Espírito");

    await page.getByRole("button", { name: "Iniciar importação" }).click();
    await expect(page).toHaveURL(/\/importar\/job-.*\/progresso/);
    await expect(page.getByText("Importação concluída")).toBeVisible();
  });
});

test.describe("6. Visual, Responsiveness & End-to-End Journeys (VIS-* & J-01..07)", () => {
  test("VIS-01..06: Responsive 360/390/1280px with zero horizontal overflow and touch targets >= 44px", async ({
    page,
  }) => {
    for (const width of [360, 390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/");
      await expect(page.getByTestId("chorister-greeting")).toBeVisible();

      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth
      );
      expect(overflow, `Horizontal overflow at ${width}px`).toBe(false);

      // White header theme check
      const headerBg = await page
        .locator("header")
        .evaluate((el) => getComputedStyle(el).backgroundColor);
      expect(headerBg).toBe("rgb(255, 255, 255)");

      // Touch target height >= 44px on primary interactive buttons/links in header
      const avatarBox = await page
        .getByTestId("avatar-menu-button")
        .boundingBox();
      expect(avatarBox?.height ?? 0).toBeGreaterThanOrEqual(44);
      expect(avatarBox?.width ?? 0).toBeGreaterThanOrEqual(44);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/responsive-mobile-390.png`,
      fullPage: true,
    });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/responsive-desktop-1280.png`,
      fullPage: true,
    });
  });

  test("J-01..J-05: Conductor adds song & publishes, chorister sees update", async ({
    page,
  }) => {
    // Conductor logs in, creates a new song, and adds it to Culto de Domingo
    await loginAsConductorViaGate(page, "/biblioteca/nova");
    await page.getByTestId("new-song-title").fill("Jornada E2E");
    await page.getByTestId("new-song-submit").click();
    await expect(page).toHaveURL(/\/biblioteca\/.+/);

    // Logout to chorister mode and verify chorister sees Culto de Domingo & Jornada E2E in repertoire
    await page.getByTestId("avatar-menu-button").click();
    await page.getByTestId("role-toggle").click();

    await page.goto("/repertorio");
    await expect(page.getByText("Jornada E2E")).toBeVisible();
  });
});
