import { beforeEach, describe, expect, it, vi } from "vitest";
import { sealData } from "iron-session";
import { NextRequest } from "next/server";
import {
  buildRegenteSessionOptions,
  REGENTE_SESSION_COOKIE_NAME,
} from "@/server/auth/regente";

const TEST_SECRET = "test-session-secret-with-at-least-32-characters";

const {
  mockDeleteStorage,
  mockFindById,
  mockFindByIds,
  mockListExpiredTrash,
  mockDeletePermanently,
} = vi.hoisted(() => ({
  mockDeleteStorage: vi.fn(),
  mockFindById: vi.fn(),
  mockFindByIds: vi.fn(),
  mockListExpiredTrash: vi.fn(),
  mockDeletePermanently: vi.fn(),
}));

// Real PurgeSongUseCase over a mocked file store and repository.
vi.mock("@/server/di/files.container", async () => {
  const { PurgeSongUseCase } = await import(
    "@/server/application/use-cases/files/purge-song.usecase"
  );
  return {
    purgeSongUseCase: new PurgeSongUseCase(
      { put: vi.fn(), get: vi.fn(), open: vi.fn(), delete: mockDeleteStorage },
      {
        attachFile: vi.fn(),
        findById: mockFindById,
        deletePermanently: mockDeletePermanently,
      }
    ),
  };
});

vi.mock("@/server/infrastructure/db/mongodb-song.repository", () => ({
  MongoSongRepository: vi.fn().mockImplementation(() => ({
    findByIds: mockFindByIds,
    listExpiredTrash: mockListExpiredTrash,
    deletePermanently: mockDeletePermanently,
  })),
}));

import { POST } from "./route";

async function makeAuthedRequest(body: unknown): Promise<NextRequest> {
  const opts = buildRegenteSessionOptions(TEST_SECRET);
  const seal = await sealData(
    { isConductor: true, authenticatedAt: Date.now() },
    { password: opts.password, ttl: opts.ttl }
  );

  return new NextRequest("http://localhost/api/trash/purge", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: `${REGENTE_SESSION_COOKIE_NAME}=${seal}`,
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/trash/purge", () => {
  beforeEach(() => {
    process.env.SESSION_SECRET = TEST_SECRET;
    vi.clearAllMocks();
  });

  it("returns 401 without conductor session", async () => {
    const req = new NextRequest("http://localhost/api/trash/purge", {
      method: "POST",
      body: JSON.stringify({ purgeExpired: true }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("deletes storage files first and then deletes MongoDB documents", async () => {
    const order: string[] = [];
    mockDeleteStorage.mockImplementation(async (key: string) => {
      order.push(`storage:${key}`);
    });
    mockDeletePermanently.mockImplementation(async (id: string) => {
      order.push(`mongo:${id}`);
    });

    const song = {
      id: "song-1",
      choirId: "default",
      deleteAt: "2026-01-01T00:00:00.000Z",
      files: [
        {
          id: "f1",
          active: true,
          storageKey: "/songs/s1.pdf",
          opus: { storageKey: "/songs/s1.opus" },
        },
        { id: "f0", active: false, storageKey: "/songs/s0.pdf" },
      ],
    };
    mockFindByIds.mockResolvedValue([song]);
    mockFindById.mockResolvedValue(song);

    const req = await makeAuthedRequest({ ids: ["song-1"] });
    const res = await POST(req);
    const json = (await res.json()) as { purgedCount: number; purgedIds: string[] };

    expect(res.status).toBe(200);
    expect(json).toEqual({ purgedCount: 1, purgedIds: ["song-1"] });
    expect(order).toEqual([
      "storage:/songs/s1.pdf",
      "storage:/songs/s1.opus",
      "storage:/songs/s0.pdf",
      "mongo:song-1",
    ]);
  });

  it("does not delete MongoDB document if storage deletion fails", async () => {
    const song = {
      id: "song-2",
      choirId: "default",
      deleteAt: "2026-01-01T00:00:00.000Z",
      files: [{ id: "f2", storageKey: "/songs/s2.pdf" }],
    };
    mockListExpiredTrash.mockResolvedValue([song]);
    mockFindById.mockResolvedValue(song);
    mockDeleteStorage.mockRejectedValue(new Error("Storage unavailable"));

    const req = await makeAuthedRequest({ purgeExpired: true });
    const res = await POST(req);

    expect(res.status).toBe(500);
    expect(mockDeletePermanently).not.toHaveBeenCalled();
  });
});
