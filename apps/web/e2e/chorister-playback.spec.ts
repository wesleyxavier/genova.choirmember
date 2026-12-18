/**
 * Chorister listening and downloading, end to end: real UI, real BFF, real GridFS,
 * and audio the browser really decodes. The offline test runs with the service worker on.
 */
import fs from "node:fs";
import { expect, test, type APIRequestContext, type Page, type TestInfo } from "@playwright/test";
import type { Db, MongoClient } from "mongodb";
import {
  REGENTE_EMAIL,
  REGENTE_PIN,
  SCREENSHOT_DIR,
  connectTestDb,
  resetTestDb,
  warmUpRoutes,
} from "./support/app";

const FILES_CACHE = "choir-song-files";

let client: MongoClient;
let db: Db;
let conductor: APIRequestContext;

test.beforeAll(async ({}, info) => {
  test.setTimeout(240_000);
  ({ client, db } = await connectTestDb());
  await warmUpRoutes(info.project.use.baseURL!);
});

test.afterAll(async () => {
  if (db) await resetTestDb(db);
  await client?.close();
});

test.beforeEach(async ({ playwright, baseURL }) => {
  await resetTestDb(db);
  conductor = await playwright.request.newContext({ baseURL });
  const login = await conductor.post("/api/auth/login", {
    data: { email: REGENTE_EMAIL, pin: REGENTE_PIN },
  });
  expect(login.ok()).toBe(true);
});

test.afterEach(async () => {
  await conductor?.dispose();
});

/** A valid 8 kHz, 8-bit, mono PCM WAV with a sine tone. */
function wav(seconds: number, frequency: number): Buffer {
  const rate = 8000;
  const samples = rate * seconds;
  const out = Buffer.alloc(44 + samples);
  out.write("RIFF", 0);
  out.writeUInt32LE(36 + samples, 4);
  out.write("WAVEfmt ", 8);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(1, 22);
  out.writeUInt32LE(rate, 24);
  out.writeUInt32LE(rate, 28);
  out.writeUInt16LE(1, 32);
  out.writeUInt16LE(8, 34);
  out.write("data", 36);
  out.writeUInt32LE(samples, 40);
  for (let i = 0; i < samples; i++) {
    out[44 + i] = 128 + Math.round(40 * Math.sin((2 * Math.PI * frequency * i) / rate));
  }
  return out;
}

const pdfBytes = Buffer.from("%PDF-1.4\n% chorister e2e\n%%EOF");
const voices = {
  Soprano: wav(20, 523),
  Alto: wav(20, 440),
  Tenor: wav(20, 330),
  Bass: wav(20, 220),
};

interface StoredFile {
  label: string;
  storageKey: string;
  active: boolean;
}

async function createSong(title: string, data: { published?: boolean; presentationId?: string } = {}) {
  const res = await conductor.post("/api/songs", { data: { title, ...data } });
  expect(res.status()).toBe(201);
  return ((await res.json()) as { song: { id: string } }).song.id;
}

async function attach(songId: string, label: string, buffer: Buffer): Promise<string> {
  const pdf = label === "PDF";
  const res = await conductor.post(`/api/songs/${songId}/files`, {
    multipart: {
      type: pdf ? "pdf" : "audio",
      label,
      file: {
        name: pdf ? "partitura.pdf" : `${label.toLowerCase()}.wav`,
        mimeType: pdf ? "application/pdf" : "audio/wav",
        buffer,
      },
    },
  });
  expect(res.status()).toBe(201);
  const { song } = (await res.json()) as { song: { files: StoredFile[] } };
  return song.files.filter((f) => f.label === label && f.active).at(-1)!.storageKey;
}

async function createPresentation(
  name: string,
  songIds: string[],
  data: { published: boolean; status: string }
) {
  const res = await conductor.post("/api/presentations", {
    data: { name, ...data, songs: songIds.map((songId, i) => ({ songId, order: i + 1 })) },
  });
  expect(res.status()).toBe(201);
  return ((await res.json()) as { presentation: { id: string } }).presentation.id;
}

/** A published presentation with one song that has a PDF and the four voices. */
async function seedActiveSong(title = "Grandioso És Tu") {
  const songId = await createSong(title);
  const keys = {
    PDF: await attach(songId, "PDF", pdfBytes),
    Soprano: await attach(songId, "Soprano", voices.Soprano),
    Alto: await attach(songId, "Alto", voices.Alto),
    Tenor: await attach(songId, "Tenor", voices.Tenor),
    Bass: await attach(songId, "Bass", voices.Bass),
  };
  const presentationId = await createPresentation("Culto de Domingo", [songId], {
    published: true,
    status: "publicada",
  });
  return { songId, presentationId, keys, title };
}

/** Onboarded Soprano chorister; authenticates session in chorister mode and records blobs. */
async function asSoprano(page: Page, authenticate = true) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "choirmember_chorister_profile_v1",
      JSON.stringify({ name: "Maria", voiceId: "v-s", voiceName: "Soprano", onboarded: true })
    );
    const w = window as unknown as { __blobs: Blob[] };
    w.__blobs = [];
    const original = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (obj: Blob | MediaSource) => {
      if (obj instanceof Blob) w.__blobs.push(obj);
      return original(obj);
    };
  });
  if (authenticate) {
    const login = await page.request.post("/api/auth/login", {
      data: { email: REGENTE_EMAIL, pin: REGENTE_PIN },
    });
    expect(login.ok()).toBe(true);
    const mode = await page.request.post("/api/auth/mode", {
      data: { mode: "chorister" },
    });
    expect(mode.ok()).toBe(true);
  }
}

async function openSong(page: Page, title: string) {
  await page.goto("/repertorio");
  await page.getByTestId("repertoire-list").getByText(title).click();
  await expect(page.getByRole("dialog")).toBeVisible();
}

function track(page: Page, fileName: string) {
  return page.getByTestId("song-viewer-track").filter({ hasText: fileName });
}

/** Clicks the play button of the native controls and waits until audio time advances. */
async function play(page: Page, fileName: string) {
  const audio = track(page, fileName).locator("audio");
  await audio.scrollIntoViewIfNeeded();
  await audio.click({ position: { x: 24, y: 16 } });
  await expect
    .poll(() => audio.evaluate((a: HTMLAudioElement) => !a.paused && a.currentTime > 0.2), {
      message: `${fileName} should be playing`,
      timeout: 30_000,
    })
    .toBe(true);
  return audio;
}

async function openedPdf(page: Page) {
  const before = await page.evaluate(() => (window as unknown as { __blobs: Blob[] }).__blobs.length);
  const popupPromise = page.waitForEvent("popup", { timeout: 30_000 });
  await page.getByTestId("song-viewer-pdf").getByRole("button", { name: "Abrir" }).click();
  const popup = await popupPromise;
  const read = () =>
    page.evaluate(async (from) => {
      const blob = (window as unknown as { __blobs: Blob[] }).__blobs[from];
      if (!blob) return null;
      return { type: blob.type, bytes: Array.from(new Uint8Array(await blob.arrayBuffer())) };
    }, before);
  await expect.poll(read).toEqual({ type: "application/pdf", bytes: Array.from(pdfBytes) });
  await popup.close().catch(() => undefined);
  await expect(page.getByTestId("song-file-error")).toHaveCount(0);
}

/** Saved files as { storageKey: size }. */
function savedFiles(page: Page) {
  return page.evaluate(async (name) => {
    const cache = await caches.open(name);
    const out: Record<string, number> = {};
    for (const request of await cache.keys()) {
      const response = await cache.match(request, { ignoreVary: true });
      if (!response) continue;
      if (response.status !== 200) throw new Error(`non-200 entry in cache: ${response.status}`);
      out[new URL(request.url).pathname.split("/").pop()!] = (await response.blob()).size;
    }
    return out;
  }, FILES_CACHE);
}

async function shot(page: Page, info: TestInfo, name: string) {
  await page.screenshot({
    path: `${SCREENSHOT_DIR}/${info.project.name}/${name}.png`,
    animations: "disabled",
  });
}

test("PLAY-01: a Soprano chorister listens, downloads the Bass and opens the PDF", async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  const { title } = await seedActiveSong();
  await asSoprano(page);
  await openSong(page, title);

  await expect(page.getByTestId("song-viewer-track")).toHaveCount(4);
  await play(page, "soprano.wav");
  await shot(page, info, "chorister-song-modal-player");

  // Every voice plays, not only the one of the profile.
  for (const name of ["alto.wav", "tenor.wav", "bass.wav"]) {
    const audio = await play(page, name);
    await audio.evaluate((a: HTMLAudioElement) => a.pause());
  }

  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 30_000 }),
    track(page, "bass.wav").getByRole("button", { name: "Baixar" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("bass.wav");
  expect(fs.readFileSync(await download.path()).equals(voices.Bass)).toBe(true);

  await openedPdf(page);
});

test("PLAY-02: a chorister also reaches the player from the presentation screen", async ({ page }) => {
  const { presentationId, title } = await seedActiveSong();
  await asSoprano(page);
  await page.goto(`/apresentacoes/${presentationId}`);
  await page.getByTestId("presentation-songs-list").getByText(title).click();
  await expect(page.getByTestId("song-viewer-track")).toHaveCount(4);
  await play(page, "tenor.wav");
});

test("PLAY-03: active files are downloaded automatically, and dropped when no longer active", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const { presentationId, keys } = await seedActiveSong();
  const standaloneId = await createSong("Avulsa publicada");
  const standaloneKey = await attach(standaloneId, "Tenor", voices.Tenor);
  const hiddenId = await createSong("Em preparação");
  await attach(hiddenId, "Tenor", voices.Tenor);
  await createPresentation("Cantata", [hiddenId], { published: false, status: "preparacao" });
  const draftId = await createSong("Não publicada", { published: false });
  await attach(draftId, "Tenor", voices.Tenor);

  await asSoprano(page);
  // Home only: no song is opened and nothing is clicked.
  await page.goto("/");
  await expect
    .poll(() => savedFiles(page), { timeout: 60_000 })
    .toEqual({
      [keys.PDF]: pdfBytes.length,
      [keys.Soprano]: voices.Soprano.length,
      [keys.Alto]: voices.Alto.length,
      [keys.Tenor]: voices.Tenor.length,
      [keys.Bass]: voices.Bass.length,
      [standaloneKey]: voices.Tenor.length,
    });

  const unpublished = await conductor.post("/api/presentations", {
    data: { id: presentationId, name: "Culto de Domingo", published: false, status: "preparacao" },
  });
  expect(unpublished.ok()).toBe(true);
  await page.reload();
  await expect
    .poll(() => savedFiles(page), { timeout: 60_000 })
    .toEqual({ [standaloneKey]: voices.Tenor.length });
});

test("PLAY-04: a file not downloaded yet plays while it downloads, then stays saved", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const long = wav(480, 330);
  const songId = await createSong("Música longa");
  const key = await attach(songId, "Tenor", long);

  await asSoprano(page);
  // Keep the automatic download out of the way: this is about the first click.
  await page.route(/\/api\/songs\?audience=chorister/, (route) => route.abort());
  await openSong(page, "Música longa");
  expect(await savedFiles(page)).toEqual({});

  const partial: string[] = [];
  page.on("response", (res) => {
    if (res.url().endsWith(`/api/files/${key}`) && res.status() === 206) {
      partial.push(res.headers()["content-range"] ?? "");
    }
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 20,
    downloadThroughput: 300 * 1024,
    uploadThroughput: 300 * 1024,
  });

  await play(page, "tenor.wav");
  // Audio is running and the whole file has not arrived yet.
  expect(await savedFiles(page)).toEqual({});
  expect(partial.length).toBeGreaterThan(0);

  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });
  await expect
    .poll(() => savedFiles(page), { timeout: 90_000 })
    .toEqual({ [key]: long.length });
});

test("PLAY-05: Range requests are answered with 206 from GridFS", async ({ playwright, baseURL }) => {
  // Larger than one GridFS chunk (255 KiB), so ranges cross chunk boundaries.
  const bytes = wav(75, 440);
  const songId = await createSong("Range");
  const key = await attach(songId, "Tenor", bytes);
  const choristerApi = await playwright.request.newContext({ baseURL });
  expect(
    (await choristerApi.post("/api/auth/login", { data: { email: REGENTE_EMAIL, pin: REGENTE_PIN } })).ok()
  ).toBe(true);
  expect((await choristerApi.post("/api/auth/mode", { data: { mode: "chorister" } })).ok()).toBe(
    true
  );
  const size = bytes.length;
  try {
    for (const [header, start, end] of [
      ["bytes=0-99", 0, 99],
      ["bytes=261000-263000", 261_000, 263_000],
      [`bytes=${size - 10}-`, size - 10, size - 1],
      ["bytes=-25", size - 25, size - 1],
    ] as const) {
      const res = await choristerApi.get(`/api/files/${key}`, { headers: { Range: header } });
      expect(res.status(), header).toBe(206);
      expect(res.headers()["content-range"]).toBe(`bytes ${start}-${end}/${size}`);
      expect((await res.body()).equals(bytes.subarray(start, end + 1)), header).toBe(true);
    }

    const outside = await choristerApi.get(`/api/files/${key}`, { headers: { Range: `bytes=${size}-` } });
    expect(outside.status()).toBe(416);
    expect(outside.headers()["content-range"]).toBe(`bytes */${size}`);

    const whole = await choristerApi.get(`/api/files/${key}`);
    expect(whole.status()).toBe(200);
    expect(whole.headers()["accept-ranges"]).toBe("bytes");
    expect((await whole.body()).equals(bytes)).toBe(true);
  } finally {
    await choristerApi.dispose();
  }
});

test("PLAY-06: files that are not active stay blocked for choristers on the server", async ({
  playwright,
  baseURL,
}) => {
  const audio = wav(1, 440);
  const make = async (title: string, data: { published?: boolean } = {}) => {
    const id = await createSong(title, data);
    return { id, key: await attach(id, "Tenor", audio) };
  };

  const unpublished = await make("Não publicada", { published: false });
  const inPrep = await make("Só em preparação");
  await createPresentation("Preparação", [inPrep.id], { published: true, status: "preparacao" });
  const inUnpublished = await make("Só em apresentação despublicada");
  await createPresentation("Despublicada", [inUnpublished.id], { published: false, status: "publicada" });
  const inArchived = await make("Só em arquivada");
  await createPresentation("Arquivada", [inArchived.id], { published: true, status: "arquivada" });
  const trashed = await make("Na lixeira");
  expect((await conductor.delete(`/api/songs/${trashed.id}`)).ok()).toBe(true);
  const replaced = await make("Versão substituída");
  const currentKey = await attach(replaced.id, "Tenor", wav(1, 220));

  const anonymous = await playwright.request.newContext({ baseURL });
  const choristerApi = await playwright.request.newContext({ baseURL });
  expect(
    (await choristerApi.post("/api/auth/login", { data: { email: REGENTE_EMAIL, pin: REGENTE_PIN } })).ok()
  ).toBe(true);
  expect((await choristerApi.post("/api/auth/mode", { data: { mode: "chorister" } })).ok()).toBe(
    true
  );
  const blocked = {
    unpublished: unpublished.key,
    inPrep: inPrep.key,
    inUnpublished: inUnpublished.key,
    inArchived: inArchived.key,
    trashed: trashed.key,
    replacedVersion: replaced.key,
  };
  try {
    // Unauthenticated callers cannot even read active files.
    expect((await anonymous.get(`/api/files/${currentKey}`)).status()).toBe(401);

    for (const [name, key] of Object.entries(blocked)) {
      expect((await choristerApi.get(`/api/files/${key}`)).status(), name).toBe(401);
      expect(
        (await choristerApi.get(`/api/files/${key}`, { headers: { Range: "bytes=0-9" } })).status(),
        `${name} with Range`
      ).toBe(401);
      // The conductor still reads all of them.
      expect((await conductor.get(`/api/files/${key}`)).status(), `${name} as conductor`).toBe(200);
    }
    expect((await choristerApi.get(`/api/files/${currentKey}`)).status()).toBe(200);

    const listed = (await (await choristerApi.get("/api/songs")).json()) as {
      songs: Array<{ title: string; files: StoredFile[] }>;
    };
    expect(listed.songs.map((s) => s.title)).toEqual(["Versão substituída"]);
    expect(listed.songs[0].files.map((f) => f.storageKey)).toEqual([currentKey]);

    // Publishing is what opens access.
    const publish = await conductor.post("/api/songs", {
      data: { id: unpublished.id, title: "Não publicada", published: true, status: "ativa" },
    });
    expect(publish.ok()).toBe(true);
    expect((await choristerApi.get(`/api/files/${unpublished.key}`)).status()).toBe(200);
  } finally {
    await anonymous.dispose();
    await choristerApi.dispose();
  }
});

test.describe("with the service worker active", () => {
  test.use({ serviceWorkers: "allow" });

  test("PLAY-07: without internet the saved audio plays and the saved PDF opens", async ({
    page: onlinePage,
    context,
  }, info) => {
    test.setTimeout(180_000);
    let page = onlinePage;
    const { title, keys } = await seedActiveSong();
    await asSoprano(page);

    // One visit to the home screen with internet. /repertorio is never opened online.
    await page.goto("/");
    await expect
      .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), {
        timeout: 60_000,
      })
      .toBe(true);
    await expect
      .poll(async () => Object.keys(await savedFiles(page)).sort(), { timeout: 60_000 })
      .toEqual(Object.values(keys).sort());
    await expect
      .poll(
        () =>
          page.evaluate(async () => {
            for (const name of ["choir-pages", "choir-pages-rsc"]) {
              const cache = await caches.open(name);
              for (const path of ["/", "/repertorio", "/recados", "/bem-vindo"]) {
                if (!(await cache.match(path, { ignoreVary: true }))) return false;
              }
            }
            return true;
          }),
        { timeout: 60_000 }
      )
      .toBe(true);

    // Close the app, lose the connection, open the app again.
    await page.close();
    await context.setOffline(true);
    page = await context.newPage();
    await asSoprano(page, false);
    await page.goto("/");

    expect(await page.evaluate(() => navigator.onLine)).toBe(false);
    // Control: the service worker really has no network now.
    expect(
      await page.evaluate(() =>
        fetch(`/api/files/${"f".repeat(24)}`).then(
          (res) => `answered ${res.status}`,
          () => "network error"
        )
      )
    ).toBe("network error");

    await page.locator("header nav:visible").getByRole("link", { name: "Repertório" }).click();
    await expect(page).toHaveURL(/\/repertorio$/);
    await page.getByTestId("repertoire-list").getByText(title).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByTestId("song-viewer-track")).toHaveCount(4);

    const audio = await play(page, "tenor.wav");
    await shot(page, info, "chorister-offline-playing");

    // Seeking needs the service worker to answer Range from the saved file.
    await audio.evaluate((a: HTMLAudioElement) => {
      a.currentTime = 15;
    });
    await expect
      .poll(() => audio.evaluate((a: HTMLAudioElement) => !a.paused && a.currentTime > 15.2), {
        timeout: 15_000,
      })
      .toBe(true);
    expect(
      await page.evaluate(async (key) => {
        const res = await fetch(`/api/files/${key}`, { headers: { Range: "bytes=100-199" } });
        return {
          status: res.status,
          contentRange: res.headers.get("content-range"),
          bytes: Array.from(new Uint8Array(await res.arrayBuffer())),
        };
      }, keys.Tenor)
    ).toEqual({
      status: 206,
      contentRange: `bytes 100-199/${voices.Tenor.length}`,
      bytes: Array.from(voices.Tenor.subarray(100, 200)),
    });

    // Chromium does not report downloads under offline emulation, so assert the
    // file the "Baixar" button hands to the browser.
    await track(page, "bass.wav").getByRole("button", { name: "Baixar" }).click();
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const blob = (window as unknown as { __blobs: Blob[] }).__blobs.at(-1);
          if (!blob || blob.type !== "audio/wav") return null;
          return Array.from(new Uint8Array(await blob.arrayBuffer()));
        })
      )
      .toEqual(Array.from(voices.Bass));
    await expect(page.getByTestId("song-file-error")).toHaveCount(0);

    // Last step: headless Chromium does not keep the opener usable after a PDF tab.
    await openedPdf(page);
  });
});
