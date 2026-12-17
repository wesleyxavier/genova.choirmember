import { beforeEach, describe, expect, it, vi } from "vitest";
import { sealData } from "iron-session";
import { NextRequest } from "next/server";
import {
  buildRegenteSessionOptions,
  REGENTE_SESSION_COOKIE_NAME,
} from "@/lib/auth/regente";

const TEST_SECRET = "test-session-secret-with-at-least-32-characters";

const {
  mockUpload,
  mockCreateFolder,
  mockGetDecryptedRefreshToken,
  mockCreateJob,
  mockUpdateJobProgress,
  mockListByChoirWithOptions,
  mockCreateSong,
  mockSaveSong,
  mockFindSongById,
} = vi.hoisted(() => ({
  mockUpload: vi.fn(),
  mockCreateFolder: vi.fn(),
  mockGetDecryptedRefreshToken: vi.fn(),
  mockCreateJob: vi.fn(),
  mockUpdateJobProgress: vi.fn(),
  mockListByChoirWithOptions: vi.fn(),
  mockCreateSong: vi.fn(),
  mockSaveSong: vi.fn(),
  mockFindSongById: vi.fn(),
}));

vi.mock("@/server/di/storage.container", () => ({
  getActiveStorageGateway: () => ({
    providerId: "local",
    providerName: "Local Disk",
    isConfigured: () => true,
    upload: mockUpload,
    createFolder: mockCreateFolder,
  }),
}));

vi.mock("@/server/infrastructure/db/mongodb-drive-connection.repository", () => ({
  MongoDriveConnectionRepository: vi.fn().mockImplementation(() => ({
    getDecryptedRefreshToken: mockGetDecryptedRefreshToken,
  })),
}));

vi.mock("@/server/infrastructure/db/mongodb-import-job.repository", () => ({
  MongoImportJobRepository: vi.fn().mockImplementation(() => ({
    create: mockCreateJob,
    updateProgress: mockUpdateJobProgress,
  })),
}));

vi.mock("@/server/infrastructure/db/mongodb-song.repository", () => ({
  normalizeSongTitle: (t: string) => t.toLowerCase().trim(),
  MongoSongRepository: vi.fn().mockImplementation(() => ({
    listByChoirWithOptions: mockListByChoirWithOptions,
    create: mockCreateSong,
    save: mockSaveSong,
    findById: mockFindSongById,
  })),
}));

import { POST } from "./route";

async function makeAuthedRequest(body: unknown): Promise<NextRequest> {
  const opts = buildRegenteSessionOptions(TEST_SECRET);
  const seal = await sealData(
    { isConductor: true, authenticatedAt: Date.now() },
    { password: opts.password, ttl: opts.ttl }
  );

  return new NextRequest("http://localhost/api/import/google-drive", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: `${REGENTE_SESSION_COOKIE_NAME}=${seal}`,
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/import/google-drive", () => {
  beforeEach(() => {
    process.env.SESSION_SECRET = TEST_SECRET;
    process.env.GOOGLE_DRIVE_CLIENT_ID = "client-id";
    process.env.GOOGLE_DRIVE_CLIENT_SECRET = "client-secret";
    vi.clearAllMocks();
  });

  it("returns 401 without conductor session", async () => {
    const req = new NextRequest("http://localhost/api/import/google-drive", {
      method: "POST",
      body: JSON.stringify({ folderId: "folder-1" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("returns 400 when folderId and files are missing", async () => {
    const req = await makeAuthedRequest({});
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("creates ImportJob, copies originals to Kit de Ensaio, and creates songs with pending conversion", async () => {
    mockGetDecryptedRefreshToken.mockResolvedValue("refresh-token-1");
    mockListByChoirWithOptions.mockResolvedValue([]);
    mockCreateJob.mockImplementation(async (input) => ({
      id: "job-1",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      ...input,
    }));
    mockUpdateJobProgress.mockImplementation(async (id, patch) => ({
      id,
      choirId: "default",
      source: "google-drive",
      folderId: "folder-1",
      folderName: "Kit de Ensaio",
      totalFiles: 2,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:01.000Z",
      ...patch,
    }));
    mockUpload.mockImplementation(async ({ path, content }) => ({
      path,
      size: content.byteLength,
    }));
    mockCreateSong.mockImplementation(async (input) => ({
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      ...input,
    }));
    mockSaveSong.mockResolvedValue(undefined);
    mockFindSongById.mockImplementation(async (id) => ({
      id,
      choirId: "default",
      presentationId: "",
      title: "Hino 1",
      note: null,
      published: true,
      status: "ativa",
      files: [],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    }));

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: "access-1" }), {
          status: 200,
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            files: [
              {
                id: "drive-file-1",
                name: "Hino 1 - Soprano.mp3",
                mimeType: "audio/mpeg",
              },
              {
                id: "drive-file-2",
                name: "Hino 1.pdf",
                mimeType: "application/pdf",
              },
            ],
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(new Uint8Array([1, 2, 3, 4]), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(new Uint8Array([5, 6, 7]), { status: 200 })
      );

    vi.stubGlobal("fetch", fetchMock);

    const req = await makeAuthedRequest({ folderId: "folder-1" });
    const res = await POST(req);
    const json = await res.json();

    vi.unstubAllGlobals();

    expect(res.status).toBe(200);
    expect(mockCreateFolder).toHaveBeenCalledWith("Kit de Ensaio");
    expect(mockUpload).toHaveBeenCalledTimes(2);
    expect(mockUpload.mock.calls[0][0].path).toContain("Kit de Ensaio/");
    expect(mockCreateJob).toHaveBeenCalledTimes(1);
    expect(mockUpdateJobProgress).toHaveBeenCalledWith("job-1", {
      status: "completed",
      processedFiles: 2,
      createdSongs: 1,
      errors: [],
    });
    expect(json.job.status).toBe("completed");
    expect(json.songs).toHaveLength(1);
    expect(mockCreateSong).toHaveBeenCalledTimes(1);
    const createdFile = mockCreateSong.mock.calls[0][0].files[0];
    expect(createdFile.original).toBeDefined();
    expect(createdFile.conversion.status).toBe("pending");
  });
});
