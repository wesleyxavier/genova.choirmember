import { describe, expect, it, vi } from "vitest";
import type { Choir, Presentation, Song } from "@/shared/domain/entities/choir";
import type { IChoirRepository } from "@/shared/domain/interfaces/ichoir.repository";
import type { IPresentationRepository } from "@/shared/domain/interfaces/ipresentation.repository";
import type { ISongRepository } from "@/shared/domain/interfaces/isong.repository";
import { SyncRepertoireFromStorageUseCase } from "./sync-repertoire-from-storage.usecase";

function createInMemoryRepos() {
  const choirs = new Map<string, Choir>();
  const presentations = new Map<string, Presentation>();
  const songs = new Map<string, Song>();

  const choirRepo: IChoirRepository = {
    async findBySlug(slug) {
      return [...choirs.values()].find((c) => c.slug === slug) ?? null;
    },
    async save(choir) {
      choirs.set(choir.id, choir);
    },
    async updateConductorNote(choirId, note) {
      const existing = choirs.get(choirId);
      if (existing) choirs.set(choirId, { ...existing, conductorNote: note });
    },
  };

  const presentationRepo: IPresentationRepository = {
    async listByChoir(choirId) {
      return [...presentations.values()].filter((p) => p.choirId === choirId);
    },
    async findById(id) {
      return presentations.get(id) ?? null;
    },
    async save(presentation) {
      presentations.set(presentation.id, presentation);
    },
    async delete(id) {
      presentations.delete(id);
    },
  };

  const songRepo: ISongRepository = {
    async listByChoir(choirId, onlyPublished = false) {
      return [...songs.values()].filter(
        (s) => s.choirId === choirId && (!onlyPublished || s.published)
      );
    },
    async listByPresentation(presentationId, onlyPublished = false) {
      return [...songs.values()].filter(
        (s) => s.presentationId === presentationId && (!onlyPublished || s.published)
      );
    },
    async findById(id) {
      return songs.get(id) ?? null;
    },
    async save(song) {
      songs.set(song.id, song);
    },
    async deletePermanently(id) {
      songs.delete(id);
    },
  };

  return { choirRepo, presentationRepo, songRepo, choirs, presentations, songs };
}

describe("SyncRepertoireFromStorageUseCase", () => {
  it("returns 0 when no storage providers are configured", async () => {
    const { choirRepo, presentationRepo, songRepo } = createInMemoryRepos();
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        providers: [{ id: "dropbox", name: "Dropbox", configured: false }],
      }),
    });

    const useCase = new SyncRepertoireFromStorageUseCase(
      choirRepo,
      presentationRepo,
      songRepo,
      mockFetch as unknown as typeof fetch
    );

    const result = await useCase.execute("ipb-jardim-alvorada");
    expect(result.importedCount).toBe(0);
    expect(result.errors).toEqual([]);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("imports songs grouped by folder, classifies files, and avoids duplicating storageKey", async () => {
    const { choirRepo, presentationRepo, songRepo, presentations, songs } =
      createInMemoryRepos();

    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/storage/providers")) {
        return {
          ok: true,
          json: async () => ({
            providers: [{ id: "dropbox", name: "Dropbox", configured: true }],
          }),
        };
      }
      if (url.includes("/api/storage/list?provider=dropbox")) {
        return {
          ok: true,
          json: async () => ({
            entries: [
              {
                name: "Culto de Domingo",
                path: "/Culto de Domingo",
                size: 0,
                isFolder: true,
              },
              {
                name: "partitura.pdf",
                path: "/Culto de Domingo/Grandioso Es Tu/partitura.pdf",
                size: 1024,
                isFolder: false,
              },
              {
                name: "soprano.mp3",
                path: "/Culto de Domingo/Grandioso Es Tu/soprano.mp3",
                size: 2048,
                isFolder: false,
              },
              {
                name: "tenor.mp3",
                path: "/Castelo Forte/tenor.mp3",
                size: 1500,
                isFolder: false,
              },
            ],
          }),
        };
      }
      return { ok: false, json: async () => ({}) };
    });

    const useCase = new SyncRepertoireFromStorageUseCase(
      choirRepo,
      presentationRepo,
      songRepo,
      mockFetch as unknown as typeof fetch
    );

    const first = await useCase.execute("ipb-jardim-alvorada");
    expect(first.importedCount).toBe(3);
    expect(first.errors).toEqual([]);
    expect(presentations.size).toBe(1);
    expect(songs.size).toBe(2);

    const grandioso = [...songs.values()].find((s) => s.title === "Grandioso Es Tu");
    expect(grandioso).toBeDefined();
    expect(grandioso?.files).toHaveLength(2);
    expect(grandioso?.files.map((f) => f.label).sort()).toEqual(["PDF", "Soprano"]);

    const castelo = [...songs.values()].find((s) => s.title === "Castelo Forte");
    expect(castelo).toBeDefined();
    expect(castelo?.files[0].label).toBe("Tenor");

    // Re-syncing the same entries should not duplicate storageKey
    const second = await useCase.execute("ipb-jardim-alvorada");
    expect(second.importedCount).toBe(0);
    expect(second.errors).toEqual([]);
    expect(songs.size).toBe(2);
    expect([...songs.values()].find((s) => s.title === "Grandioso Es Tu")?.files).toHaveLength(2);
  });

  it("records HTTP errors from /api/storage/list in result.errors", async () => {
    const { choirRepo, presentationRepo, songRepo } = createInMemoryRepos();

    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/storage/providers")) {
        return {
          ok: true,
          json: async () => ({
            providers: [{ id: "dropbox", name: "Dropbox", configured: true }],
          }),
        };
      }
      if (url.includes("/api/storage/list?provider=dropbox")) {
        return {
          ok: false,
          status: 500,
          json: async () => ({ error: "Dropbox list failed (500)" }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    const useCase = new SyncRepertoireFromStorageUseCase(
      choirRepo,
      presentationRepo,
      songRepo,
      mockFetch as unknown as typeof fetch
    );

    const result = await useCase.execute("ipb-jardim-alvorada");
    expect(result.importedCount).toBe(0);
    expect(result.errors).toEqual(["Dropbox: Dropbox list failed (500)"]);
  });
});
