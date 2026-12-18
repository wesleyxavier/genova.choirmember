// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sealData } from "iron-session";
import { NextRequest } from "next/server";
import {
  buildRegenteSessionOptions,
  REGENTE_SESSION_COOKIE_NAME,
} from "@/server/auth/regente";
import {
  SongFileAccessDeniedError,
  SongNotFoundError,
  StoredFileNotFoundError,
} from "@/server/domain/errors/song-file.errors";

const { mockAttach, mockGet } = vi.hoisted(() => ({
  mockAttach: vi.fn(),
  mockGet: vi.fn(),
}));

vi.mock("@/server/di/files.container", () => ({
  attachSongFileUseCase: { execute: mockAttach },
  getSongFileUseCase: { execute: mockGet },
}));

import { POST } from "../songs/[id]/files/route";
import { GET } from "./[key]/route";

const TEST_SECRET = "test-session-secret-with-at-least-32-characters";

async function sessionCookie(
  mode: "conductor" | "chorister" = "conductor"
): Promise<string> {
  const opts = buildRegenteSessionOptions(TEST_SECRET);
  const seal = await sealData(
    {
      authenticated: true,
      role: "conductor",
      mode,
      isConductor: mode === "conductor",
      authenticatedAt: Date.now(),
    },
    { password: opts.password, ttl: opts.ttl }
  );
  return `${REGENTE_SESSION_COOKIE_NAME}=${seal}`;
}

function uploadRequest(cookie?: string): NextRequest {
  const request = new NextRequest("http://localhost/api/songs/song-1/files", {
    method: "POST",
    headers: cookie ? { cookie } : {},
  });
  // Stub the multipart parser; jsdom's File has no arrayBuffer(), hence the node environment.
  const form = new FormData();
  form.append("type", "pdf");
  form.append("label", "PDF");
  form.append("file", new File(["%PDF"], "score.pdf", { type: "application/pdf" }));
  Object.defineProperty(request, "formData", { value: async () => form });
  return request;
}

const songContext = { params: Promise.resolve({ id: "song-1" }) };
const keyContext = { params: Promise.resolve({ key: "abc" }) };

describe("file routes", () => {
  beforeEach(() => {
    process.env.SESSION_SECRET = TEST_SECRET;
    vi.clearAllMocks();
  });

  describe("POST /api/songs/:id/files", () => {
    it("returns 401 without a conductor session", async () => {
      const res = await POST(uploadRequest(), songContext);
      expect(res.status).toBe(401);
      expect(mockAttach).not.toHaveBeenCalled();
    });

    it("returns 404 when the song does not exist", async () => {
      mockAttach.mockRejectedValue(new SongNotFoundError("song-1"));
      const res = await POST(uploadRequest(await sessionCookie()), songContext);
      expect(res.status).toBe(404);
    });

    it("returns 500 when the store fails", async () => {
      mockAttach.mockRejectedValue(new Error("GridFS unavailable"));
      const res = await POST(uploadRequest(await sessionCookie()), songContext);
      expect(res.status).toBe(500);
    });

    it("returns 201 with the updated song", async () => {
      mockAttach.mockResolvedValue({ id: "song-1", files: [] });
      const res = await POST(uploadRequest(await sessionCookie()), songContext);
      expect(res.status).toBe(201);
      expect(await res.json()).toEqual({ song: { id: "song-1", files: [] } });
      expect(mockAttach).toHaveBeenCalledWith(
        expect.objectContaining({ songId: "song-1", type: "pdf", fileName: "score.pdf" })
      );
    });
  });

  describe("GET /api/files/:key", () => {
    const content = new Uint8Array(Array.from({ length: 100 }, (_, i) => i));
    const stored = {
      fileName: "tenor.opus",
      mimeType: "audio/ogg",
      size: content.byteLength,
      stream: (range?: { start: number; end: number }) =>
        new Blob([range ? content.slice(range.start, range.end + 1) : content]).stream(),
    };
    const get = async (headers: Record<string, string> = {}) =>
      GET(new NextRequest("http://localhost/api/files/abc", { headers }), keyContext);

    it("returns 401 without a session", async () => {
      const res = await get();
      expect(res.status).toBe(401);
      expect(mockGet).not.toHaveBeenCalled();
    });

    it("returns 401 when the session cookie is invalid", async () => {
      const res = await get({ cookie: `${REGENTE_SESSION_COOKIE_NAME}=tampered` });
      expect(res.status).toBe(401);
      expect(mockGet).not.toHaveBeenCalled();
    });

    it("serves an available file for an authenticated session in chorister mode", async () => {
      mockGet.mockResolvedValue(stored);
      const res = await get({ cookie: await sessionCookie("chorister") });
      expect(res.status).toBe(200);
      expect(mockGet).toHaveBeenCalledWith("abc", "chorister");
    });

    it("returns 401 in chorister mode when the file is not active/available", async () => {
      mockGet.mockRejectedValue(new SongFileAccessDeniedError());
      const res = await get({ cookie: await sessionCookie("chorister") });
      expect(res.status).toBe(401);
      expect(mockGet).toHaveBeenCalledWith("abc", "chorister");
    });

    it("returns 404 for an unknown key", async () => {
      mockGet.mockRejectedValue(new StoredFileNotFoundError());
      const res = await get({ cookie: await sessionCookie() });
      expect(res.status).toBe(404);
      expect(mockGet).toHaveBeenCalledWith("abc", "conductor");
    });

    it("returns 200 with the stored Content-Type and bytes", async () => {
      mockGet.mockResolvedValue(stored);
      const res = await get({ cookie: await sessionCookie() });
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toBe("audio/ogg");
      expect(res.headers.get("content-length")).toBe("100");
      expect(res.headers.get("accept-ranges")).toBe("bytes");
      expect(new Uint8Array(await res.arrayBuffer())).toEqual(content);
    });

    it.each([
      ["bytes=10-19", "bytes 10-19/100", content.slice(10, 20)],
      ["bytes=90-", "bytes 90-99/100", content.slice(90)],
      ["bytes=-5", "bytes 95-99/100", content.slice(95)],
    ])("answers %s with 206", async (range, contentRange, expected) => {
      mockGet.mockResolvedValue(stored);
      const res = await get({ cookie: await sessionCookie("chorister"), range });
      expect(res.status).toBe(206);
      expect(res.headers.get("content-range")).toBe(contentRange);
      expect(res.headers.get("content-length")).toBe(String(expected.byteLength));
      expect(new Uint8Array(await res.arrayBuffer())).toEqual(expected);
    });

    it("answers 416 when the range starts past the end", async () => {
      mockGet.mockResolvedValue(stored);
      const res = await get({
        cookie: await sessionCookie("chorister"),
        range: "bytes=100-",
      });
      expect(res.status).toBe(416);
      expect(res.headers.get("content-range")).toBe("bytes */100");
    });

    it("does not answer a range for a blocked file", async () => {
      mockGet.mockRejectedValue(new SongFileAccessDeniedError());
      const res = await get({
        cookie: await sessionCookie("chorister"),
        range: "bytes=0-9",
      });
      expect(res.status).toBe(401);
    });
  });
});
