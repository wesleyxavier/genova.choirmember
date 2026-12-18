import { describe, expect, it, vi, beforeEach } from "vitest";
import type { Collection, Db } from "mongodb";
import type {
  Choir,
  DriveConnection,
  ImportJob,
  Notice,
  Presentation,
  Song,
} from "@/shared/domain/entities/choir";
import { ensureMongoIndexes, resetMongoClientCacheForTests } from "./mongodb.client";
import { MongoRateLimitStore, type RateLimitDocument } from "./mongodb-rate-limit.store";
import {
  DEFAULT_CHOIR_VOICES,
  MongoChoirRepository,
  type ChoirDocument,
} from "./mongodb-choir.repository";
import { MongoSongRepository } from "./mongodb-song.repository";
import { MongoPresentationRepository } from "./mongodb-presentation.repository";
import { MongoNoticeRepository } from "./mongodb-notice.repository";
import { MongoImportJobRepository } from "./mongodb-import-job.repository";
import {
  decryptRefreshToken,
  encryptRefreshToken,
  MongoDriveConnectionRepository,
} from "./mongodb-drive-connection.repository";
import {
  RepositoryConflictError,
  RepositoryValidationError,
} from "./repository.errors";

function matchesFilter(doc: Record<string, unknown>, filter: Record<string, unknown>): boolean {
  for (const [key, cond] of Object.entries(filter)) {
    if (key === "$or" && Array.isArray(cond)) {
      if (!cond.some((sub) => matchesFilter(doc, sub as Record<string, unknown>))) {
        return false;
      }
      continue;
    }

    // Support nested path like "files.voiceId" or "assets.voiceId"
    const value = key.includes(".")
      ? key.split(".").reduce<unknown>((acc, part) => {
          if (Array.isArray(acc)) {
            return acc.map((item) =>
              item && typeof item === "object"
                ? (item as Record<string, unknown>)[part]
                : undefined
            );
          }
          if (acc && typeof acc === "object") {
            return (acc as Record<string, unknown>)[part];
          }
          return undefined;
        }, doc)
      : doc[key];

    if (cond && typeof cond === "object" && !Array.isArray(cond) && !(cond instanceof Date)) {
      const ops = cond as Record<string, unknown>;
      if ("$ne" in ops) {
        if (value === ops.$ne) return false;
      }
      if ("$in" in ops && Array.isArray(ops.$in)) {
        if (Array.isArray(value)) {
          if (!value.some((v) => ops.$in && (ops.$in as unknown[]).includes(v))) {
            return false;
          }
        } else if (!ops.$in.includes(value)) {
          return false;
        }
      }
      if ("$exists" in ops) {
        const exists = value !== undefined;
        if (ops.$exists !== exists) return false;
      }
      if ("$lte" in ops) {
        if (typeof value !== "string" || value > String(ops.$lte)) return false;
      }
      continue;
    }

    if (value !== cond) return false;
  }
  return true;
}

function createFakeCollection<T extends Record<string, any>>(initial: T[] = []): Collection<T> {
  const docs: T[] = initial.map((d) => ({ ...d }));

  const cursor = (items: T[]) => ({
    sort: () => cursor(items),
    toArray: async () => items.map((d) => ({ ...d })),
  });

  return {
    findOne: async (filter: Record<string, unknown>) => {
      const found = docs.find((d) => matchesFilter(d, filter));
      return found ? ({ ...found } as T) : null;
    },
    find: (filter: Record<string, unknown> = {}) => {
      const matched = docs.filter((d) => matchesFilter(d, filter));
      return cursor(matched);
    },
    updateOne: async (
      filter: Record<string, unknown>,
      update: { $set?: Record<string, unknown>; $unset?: Record<string, unknown> },
      options?: { upsert?: boolean }
    ) => {
      const idx = docs.findIndex((d) => matchesFilter(d, filter));
      if (idx >= 0) {
        const next = { ...docs[idx], ...(update.$set ?? {}) } as Record<string, unknown>;
        if (update.$unset) {
          for (const k of Object.keys(update.$unset)) {
            delete next[k];
          }
        }
        docs[idx] = next as T;
        return { matchedCount: 1, modifiedCount: 1 };
      }
      if (options?.upsert) {
        const filterDefaults: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(filter)) {
          if (typeof v !== "object" || v === null) {
            filterDefaults[k] = v;
          }
        }
        const created = { ...filterDefaults, ...(update.$set ?? {}) } as T;
        docs.push(created);
        return { matchedCount: 0, upsertedCount: 1 };
      }
      return { matchedCount: 0, modifiedCount: 0 };
    },
    deleteOne: async (filter: Record<string, unknown>) => {
      const idx = docs.findIndex((d) => matchesFilter(d, filter));
      if (idx >= 0) {
        docs.splice(idx, 1);
        return { deletedCount: 1 };
      }
      return { deletedCount: 0 };
    },
    deleteMany: async (filter: Record<string, unknown>) => {
      let count = 0;
      for (let i = docs.length - 1; i >= 0; i--) {
        if (matchesFilter(docs[i], filter)) {
          docs.splice(i, 1);
          count++;
        }
      }
      return { deletedCount: count };
    },
  } as unknown as Collection<T>;
}

describe("MongoDB Repositories & Client", () => {
  beforeEach(() => {
    resetMongoClientCacheForTests();
  });

  it("ensures required indexes including TTL on rateLimits and NO TTL on songs.deleteAt", async () => {
    const createIndexCalls: Array<{ col: string; spec: unknown; options?: unknown }> = [];
    const fakeDb = {
      collection: (name: string) => ({
        createIndex: async (spec: unknown, options?: unknown) => {
          createIndexCalls.push({ col: name, spec, options });
          return `${name}_idx`;
        },
      }),
    } as unknown as Db;

    await ensureMongoIndexes(fakeDb);

    expect(createIndexCalls).toContainEqual({
      col: "rateLimits",
      spec: { expiresAt: 1 },
      options: { expireAfterSeconds: 0 },
    });

    const songsDeleteAtIdx = createIndexCalls.find(
      (c) =>
        c.col === "songs" &&
        JSON.stringify(c.spec) === JSON.stringify({ deleteAt: 1 })
    );
    expect(songsDeleteAtIdx).toBeDefined();
    expect(songsDeleteAtIdx?.options).toBeUndefined();
  });

  it("persists rate limit entries with expiresAt in MongoRateLimitStore", async () => {
    const col = createFakeCollection<RateLimitDocument>();
    const store = new MongoRateLimitStore(async () => col);

    await store.set("1.2.3.4", {
      attempts: 5,
      blockedUntil: 2_000_000,
      updatedAt: 1_940_000,
    });

    const loaded = await store.get("1.2.3.4");
    expect(loaded).toEqual({
      attempts: 5,
      blockedUntil: 2_000_000,
      updatedAt: 1_940_000,
    });

    await store.delete("1.2.3.4");
    expect(await store.get("1.2.3.4")).toBeNull();
  });

  it("initializes default S, C, T, B voices and blocks deleting voices with linked song files", async () => {
    const choirCol = createFakeCollection<ChoirDocument>();
    const songCol = createFakeCollection<{ choirId: string; files?: Array<{ voiceId?: string }> }>([
      { choirId: "default", files: [{ voiceId: "soprano" }] },
    ]);
    const repo = new MongoChoirRepository(
      async () => choirCol,
      async () => songCol
    );

    const choir = await repo.getOrCreateDefault("default");
    expect(choir.voices?.map((v) => v.abbr)).toEqual(["S", "C", "T", "B"]);
    expect(choir.voices).toHaveLength(DEFAULT_CHOIR_VOICES.length);

    // Physical deletion of soprano should fail with 409 Conflict
    const withoutSoprano = choir.voices!.filter((v) => v.id !== "soprano");
    await expect(
      repo.updateProfile("default", { voices: withoutSoprano })
    ).rejects.toBeInstanceOf(RepositoryConflictError);

    // Deactivating soprano (active: false) should succeed
    const deactivated = choir.voices!.map((v) =>
      v.id === "soprano" ? { ...v, active: false } : v
    );
    const updated = await repo.updateProfile("default", { voices: deactivated });
    expect(updated.voices?.find((v) => v.id === "soprano")?.active).toBe(false);
  });

  it("blocks duplicate titleNorm, soft-deletes (+30d), restores, and filters chorister songs", async () => {
    const col = createFakeCollection<Song>();
    const repo = new MongoSongRepository(async () => col);

    const song1 = await repo.create({
      choirId: "default",
      presentationId: "p1",
      title: "Santo, Santo, Santo!",
      note: null,
      published: true,
      status: "ativa",
      files: [],
    });

    await repo.create({
      choirId: "default",
      presentationId: "p1",
      title: "Rascunho Secreto",
      note: null,
      published: true,
      status: "rascunho",
      files: [],
    });

    // Duplicate titleNorm (accents/case/spaces normalized)
    await expect(
      repo.create({
        choirId: "default",
        presentationId: "p1",
        title: "  santo,   santo, santo! ",
        note: null,
        published: true,
        status: "ativa",
        files: [],
      })
    ).rejects.toBeInstanceOf(RepositoryConflictError);

    // Chorister sees only active non-draft non-trashed
    const choristerList = await repo.listByChoirWithOptions("default", {
      onlyActive: true,
    });
    expect(choristerList.map((s) => s.id)).toEqual([song1.id]);

    // Soft delete sets deleteAt ~30 days ahead
    const now = new Date("2026-01-01T00:00:00.000Z");
    const trashed = await repo.softDelete(song1.id, now);
    expect(trashed?.deleteAt).toBe("2026-01-31T00:00:00.000Z");

    expect(
      await repo.listByChoirWithOptions("default", { onlyActive: true })
    ).toEqual([]);

    // Restore unsets deleteAt
    const restored = await repo.restore(song1.id);
    expect(restored?.deleteAt).toBeNull();
    expect(
      (await repo.listByChoirWithOptions("default", { onlyActive: true })).map(
        (s) => s.id
      )
    ).toEqual([song1.id]);
  });

  it("preserves presentation song refs in trash for conductor and filters them for choristers", async () => {
    const presCol = createFakeCollection<Presentation>([
      {
        id: "p1",
        choirId: "default",
        name: "Páscoa",
        status: "current",
        order: 1,
        driveUrl: null,
        published: true,
        songs: [
          { songId: "s-active", order: 1, note: "Forte" },
          { songId: "s-trashed", order: 2, note: "Suave" },
        ],
      },
    ]);
    const songCol = createFakeCollection<Song>([
      {
        id: "s-active",
        choirId: "default",
        presentationId: "p1",
        title: "Ativa",
        note: null,
        published: true,
        status: "ativa",
        deleteAt: null,
        createdAt: "2026-01-01",
        updatedAt: "2026-01-01",
        files: [],
      },
      {
        id: "s-trashed",
        choirId: "default",
        presentationId: "p1",
        title: "Na Lixeira",
        note: null,
        published: true,
        status: "ativa",
        deleteAt: "2026-02-01",
        createdAt: "2026-01-01",
        updatedAt: "2026-01-01",
        files: [],
      },
    ]);

    const repo = new MongoPresentationRepository(
      async () => presCol,
      async () => songCol
    );

    const conductorPres = await repo.listByChoirWithOptions("default", {
      onlyPublished: false,
    });
    expect(conductorPres[0].songs).toHaveLength(2);

    const choristerPres = await repo.listByChoirWithOptions("default", {
      onlyPublished: true,
    });
    expect(choristerPres[0].songs).toEqual([
      { songId: "s-active", order: 1, note: "Forte" },
    ]);
  });

  it("enforces <= 200 chars on notices", async () => {
    const col = createFakeCollection<Notice>();
    const repo = new MongoNoticeRepository(async () => col);

    await expect(
      repo.create("default", "a".repeat(201))
    ).rejects.toBeInstanceOf(RepositoryValidationError);

    const created = await repo.create("default", "Ensaio sábado às 18h");
    expect(created.text).toBe("Ensaio sábado às 18h");
  });

  it("tracks import jobs and encrypts Drive refresh tokens with AES-256-GCM", async () => {
    const jobCol = createFakeCollection<ImportJob>();
    const jobRepo = new MongoImportJobRepository(async () => jobCol);
    const job = await jobRepo.create({
      choirId: "default",
      source: "google-drive",
      status: "pending",
      totalFiles: 10,
      processedFiles: 0,
      createdSongs: 0,
      errors: [],
    });
    const updatedJob = await jobRepo.updateProgress(job.id, {
      status: "completed",
      processedFiles: 10,
      createdSongs: 4,
    });
    expect(updatedJob?.createdSongs).toBe(4);

    const encKey = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    const cipher = encryptRefreshToken("my-secret-refresh-token", encKey);
    expect(cipher).not.toContain("my-secret-refresh-token");
    expect(decryptRefreshToken(cipher, encKey)).toBe("my-secret-refresh-token");

    const connCol = createFakeCollection<DriveConnection>();
    const connRepo = new MongoDriveConnectionRepository(
      async () => connCol,
      encKey
    );
    await connRepo.saveWithPlainToken({
      choirId: "default",
      provider: "google-drive",
      accountEmail: "regente@ipb.org",
      refreshToken: "refresh-xyz",
    });

    expect(
      await connRepo.getDecryptedRefreshToken("default", "google-drive")
    ).toBe("refresh-xyz");
  });
});
