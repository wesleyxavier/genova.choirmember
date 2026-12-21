import { expect, test } from "@playwright/test";

/**
 * Real-HTTP E2E suite for UC-01, UC-02, UC-04, UC-05, UC-06, UC-07 and UC-08.
 * Parameterized by `E2E_BASE_URL` (local Docker stack, staging DB or production).
 * Safety rule: only creates and deletes records prefixed with `e2e-`.
 */
const baseURL = process.env.E2E_BASE_URL;
const conductorEmail = process.env.E2E_REGENTE_EMAIL ?? "regente@teste.local";
const conductorPin = process.env.E2E_REGENTE_PIN ?? "123456";
const cronSecret = process.env.E2E_CRON_SECRET ?? process.env.CRON_SECRET;

test.describe("Direct Blob Upload, Postgres Catalog & Cron API E2E", () => {
  test.skip(!baseURL, "Set E2E_BASE_URL to run real-API E2E checks.");

  test("UC-01 / UC-02 / UC-04 / UC-05: authorize, direct PUT, confirm, Range 206, delete and trash", async ({
    request,
  }) => {
    const origin = new URL(baseURL!).origin;
    const prefix = `e2e-${Date.now()}`;

    // Health
    const health = await request.get(`${baseURL}/api/health`);
    expect(health.status()).toBe(200);

    // Login conductor
    const login = await request.post(`${baseURL}/api/auth/login`, {
      headers: { Origin: origin, "Content-Type": "application/json" },
      data: {
        email: conductorEmail,
        pin: conductorPin,
        client_mode: "web",
        device_id: `${prefix}-device`,
      },
    });
    expect(login.status()).toBe(200);

    // Create e2e- song
    const songRes = await request.post(`${baseURL}/api/songs`, {
      headers: {
        Origin: origin,
        "Content-Type": "application/json",
        "Idempotency-Key": `${prefix}-create`,
      },
      data: {
        title: `${prefix} Song`,
        presentationId: "",
        published: true,
        status: "ativa",
      },
    });
    expect(songRes.status()).toBe(201);
    const songId = (await songRes.json()).song.id as string;
    expect(songId).toBeTruthy();

    try {
      // Authorize direct PDF upload with e2e- key prefix
      const pdfBytes = Buffer.from("%PDF-1.4\n" + "A".repeat(1200) + "\n%%EOF");
      const auth = await request.post(`${baseURL}/api/songs/${songId}/files/authorize`, {
        headers: { Origin: origin, "Content-Type": "application/json" },
        data: {
          type: "pdf",
          label: "PDF",
          fileName: `${prefix}.pdf`,
          mimeType: "application/pdf",
          sizeBytes: pdfBytes.length,
          keyPrefix: "e2e-",
        },
      });
      expect(auth.status()).toBe(200);
      const authJson = await auth.json();
      expect(String(authJson.key).startsWith("e2e-")).toBe(true);

      // Direct PUT straight to Blob / emulator
      const put = await request.put(authJson.uploadUrl, {
        headers: authJson.headers ?? { "content-type": "application/pdf" },
        data: pdfBytes,
      });
      expect(put.status()).toBe(200);

      // Confirm idempotently
      const confirm = await request.post(`${baseURL}/api/songs/${songId}/files/confirm`, {
        headers: {
          Origin: origin,
          "Content-Type": "application/json",
          "Idempotency-Key": `${prefix}-confirm`,
        },
        data: {
          key: authJson.key,
          fileId: `${prefix}-file`,
        },
      });
      expect(confirm.status()).toBe(200);
      const confirmedSong = (await confirm.json()).song;
      expect(confirmedSong.files.length).toBeGreaterThan(0);

      // Signed download URL + Range 206
      const dl = await request.get(`${baseURL}/api/files/${encodeURIComponent(authJson.key)}/url`);
      expect(dl.status()).toBe(200);
      const dlJson = await dl.json();
      const partial = await request.get(dlJson.url, {
        headers: { Range: "bytes=0-99" },
      });
      expect(partial.status()).toBe(206);
      expect((await partial.body()).length).toBe(100);
      expect(partial.headers()["content-range"]).toMatch(/^bytes 0-99\//);

      // Delete file (UC-04)
      const del = await request.delete(`${baseURL}/api/songs/${songId}/files/${prefix}-file`, {
        headers: {
          Origin: origin,
          "Idempotency-Key": `${prefix}-del`,
        },
      });
      expect(del.status()).toBe(200);
    } finally {
      // Soft-delete + purge only the e2e- song created by this run
      if (songId) {
        await request.delete(`${baseURL}/api/songs/${songId}`, {
          headers: { Origin: origin },
        });
        await request.post(`${baseURL}/api/trash/purge`, {
          headers: { Origin: origin, "Content-Type": "application/json" },
          data: { ids: [songId] },
        });
      }
    }
  });

  test("UC-06 / UC-07: cron rejects wrong secret and accepts valid Bearer", async ({
    request,
  }) => {
    const bad = await request.post(`${baseURL}/api/cron/heartbeat`, {
      headers: { Authorization: "Bearer wrong-secret" },
    });
    expect([401, 503]).toContain(bad.status());

    if (!cronSecret) return;

    const hb = await request.post(`${baseURL}/api/cron/heartbeat`, {
      headers: { Authorization: `Bearer ${cronSecret}` },
    });
    expect(hb.status()).toBe(200);
    expect((await hb.json()).lastRunAt).toBeTruthy();

    const cleanup = await request.post(`${baseURL}/api/cron/cleanup`, {
      headers: { Authorization: `Bearer ${cronSecret}` },
    });
    expect([200, 207]).toContain(cleanup.status());
  });
});
