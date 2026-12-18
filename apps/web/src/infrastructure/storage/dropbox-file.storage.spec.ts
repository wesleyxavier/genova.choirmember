import { afterEach, describe, expect, it, vi } from "vitest";
import { DropboxFileStorage } from "./dropbox-file.storage";

describe("DropboxFileStorage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("uploads a blob via POST /api/storage/dropbox/upload", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ path: "/a.pdf" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const storage = new DropboxFileStorage();
    await storage.put("songs/a.pdf", new Blob(["pdf-content"], { type: "application/pdf" }));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/storage/dropbox/upload");
    expect(init.method).toBe("POST");
    expect(init.body).toBeInstanceOf(FormData);
  });

  it("returns null when GET /api/storage/download responds 404", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));

    const storage = new DropboxFileStorage();
    const result = await storage.get("songs/missing.pdf");
    expect(result).toBeNull();
  });
});
