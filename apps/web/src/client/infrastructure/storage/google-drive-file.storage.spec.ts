import { afterEach, describe, expect, it, vi } from "vitest";
import { GoogleDriveFileStorage } from "./google-drive-file.storage";

describe("GoogleDriveFileStorage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("uploads a blob via POST /api/storage/google-drive/upload", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ id: "gd-1", path: "Cantata/a.pdf" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const storage = new GoogleDriveFileStorage();
    const blob = new Blob(["pdf-content"], { type: "application/pdf" });
    await storage.put("Cantata de Natal/Grandioso/PDF - partitura.pdf", blob);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/storage/google-drive/upload");
    expect(init.method).toBe("POST");
    expect(init.body).toBeInstanceOf(FormData);
    const formData = init.body as FormData;
    expect(formData.get("path")).toBe("Cantata de Natal/Grandioso/PDF - partitura.pdf");
    expect(formData.get("file")).toBeTruthy();
  });

  it("throws when upload fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 500 })));

    const storage = new GoogleDriveFileStorage();
    await expect(storage.put("songs/a.pdf", new Blob(["x"]))).rejects.toThrow(
      "Failed to upload file to Google Drive (500)"
    );
  });

  it("downloads a blob via GET /api/storage/download?provider=google-drive", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("audio-bytes", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const storage = new GoogleDriveFileStorage();
    const result = await storage.get("Cantata/Hino/Soprano - voz.mp3");

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/storage/download?provider=google-drive&path=Cantata%2FHino%2FSoprano%20-%20voz.mp3"
    );
    expect(result).toBeInstanceOf(Blob);
    expect(result?.size).toBe("audio-bytes".length);
  });

  it("returns null when GET /api/storage/download responds 404", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));

    const storage = new GoogleDriveFileStorage();
    const result = await storage.get("songs/missing.pdf");
    expect(result).toBeNull();
  });
});
