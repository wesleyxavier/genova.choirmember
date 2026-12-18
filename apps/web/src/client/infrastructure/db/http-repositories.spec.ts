import { describe, expect, it, vi } from "vitest";
import type { Choir, Presentation, Song } from "@/shared/domain/entities/choir";
import type { IChoirRepository } from "@/shared/domain/interfaces/ichoir.repository";
import type { IPresentationRepository } from "@/shared/domain/interfaces/ipresentation.repository";
import type { ISongRepository } from "@/shared/domain/interfaces/isong.repository";
import { HttpChoirRepository } from "./http-choir.repository";
import { HttpNoticeRepository, type INoticeRepository, type Notice } from "./http-notice.repository";
import { HttpPresentationRepository } from "./http-presentation.repository";
import { HttpSongRepository } from "./http-song.repository";

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("HTTP repositories with IndexedDB/local cache fallback", () => {
  it("HttpChoirRepository caches GET results and falls back to cache when offline", async () => {
    const sampleChoir: Choir = {
      id: "c1",
      slug: "coral-alvorada",
      name: "Coral Alvorada",
      church: "IPB Jardim Alvorada",
      conductorNote: "Ensaio quinta 19h30",
    };

    const cache: IChoirRepository = {
      findBySlug: vi.fn().mockResolvedValue(sampleChoir),
      save: vi.fn().mockResolvedValue(undefined),
      updateConductorNote: vi.fn().mockResolvedValue(undefined),
    };

    const onlineFetch = vi.fn().mockResolvedValue(jsonResponse(sampleChoir));
    const repo = new HttpChoirRepository(cache, onlineFetch);

    const found = await repo.findBySlug("coral-alvorada");
    expect(found).toEqual(sampleChoir);
    expect(onlineFetch).toHaveBeenCalledWith(
      "/api/choir?slug=coral-alvorada",
      { method: "GET" }
    );
    expect(cache.save).toHaveBeenCalledWith(sampleChoir);

    const offlineFetch = vi.fn().mockRejectedValue(new Error("Network offline"));
    const offlineRepo = new HttpChoirRepository(cache, offlineFetch);
    const cached = await offlineRepo.findBySlug("coral-alvorada");
    expect(cached).toEqual(sampleChoir);
    expect(cache.findBySlug).toHaveBeenCalledWith("coral-alvorada");

    const mutFetch = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    const mutRepo = new HttpChoirRepository(cache, mutFetch);
    await mutRepo.updateConductorNote("c1", "Nova nota");
    expect(cache.updateConductorNote).toHaveBeenCalledWith("c1", "Nova nota");
  });

  it("HttpSongRepository caches songs on GET and falls back to cache on network error", async () => {
    const song: Song = {
      id: "s1",
      choirId: "c1",
      presentationId: "p1",
      title: "Castelo Forte",
      note: null,
      published: true,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-02T00:00:00Z",
      files: [],
    };

    const cache: ISongRepository = {
      listByChoir: vi.fn().mockResolvedValue([song]),
      listByPresentation: vi.fn().mockResolvedValue([song]),
      findById: vi.fn().mockResolvedValue(song),
      save: vi.fn().mockResolvedValue(undefined),
      deletePermanently: vi.fn().mockResolvedValue(undefined),
    };

    const onlineFetch = vi.fn().mockResolvedValue(jsonResponse([song]));
    const repo = new HttpSongRepository(cache, onlineFetch);
    const list = await repo.listByChoir("c1", true);
    expect(list).toEqual([song]);
    expect(cache.save).toHaveBeenCalledWith(song);

    const offlineFetch = vi.fn().mockRejectedValue(new Error("Offline"));
    const offlineRepo = new HttpSongRepository(cache, offlineFetch);
    const fallbackList = await offlineRepo.listByPresentation("p1", true);
    expect(fallbackList).toEqual([song]);
    expect(cache.listByPresentation).toHaveBeenCalledWith("p1", true);

    const delFetch = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    const delRepo = new HttpSongRepository(cache, delFetch);
    await delRepo.deletePermanently("s1");
    expect(cache.deletePermanently).toHaveBeenCalledWith("s1");
  });

  it("HttpPresentationRepository caches presentations on GET and falls back when offline", async () => {
    const presentation: Presentation = {
      id: "p1",
      choirId: "c1",
      name: "Páscoa 2026",
      status: "publicada",
      order: 1,
      driveUrl: null,
    };

    const cache: IPresentationRepository = {
      listByChoir: vi.fn().mockResolvedValue([presentation]),
      findById: vi.fn().mockResolvedValue(presentation),
      save: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
    };

    const onlineFetch = vi.fn().mockResolvedValue(jsonResponse([presentation]));
    const repo = new HttpPresentationRepository(cache, onlineFetch);
    const result = await repo.listByChoir("c1");
    expect(result).toEqual([presentation]);
    expect(cache.save).toHaveBeenCalledWith(presentation);

    const offlineFetch = vi.fn().mockRejectedValue(new Error("Offline"));
    const offlineRepo = new HttpPresentationRepository(cache, offlineFetch);
    const fallback = await offlineRepo.findById("p1");
    expect(fallback).toEqual(presentation);
    expect(cache.findById).toHaveBeenCalledWith("p1");
  });

  it("HttpNoticeRepository caches notices on GET and falls back when offline", async () => {
    const notice: Notice = {
      id: "n1",
      choirId: "c1",
      title: "Ensaio Extra",
      content: "Sábado às 16h",
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    };

    const cache: INoticeRepository = {
      listByChoir: vi.fn().mockResolvedValue([notice]),
      save: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
    };

    const onlineFetch = vi.fn().mockResolvedValue(jsonResponse([notice]));
    const repo = new HttpNoticeRepository(cache, onlineFetch);
    const list = await repo.listByChoir("c1");
    expect(list).toEqual([notice]);
    expect(cache.save).toHaveBeenCalledWith(notice);

    const offlineFetch = vi.fn().mockRejectedValue(new Error("Offline"));
    const offlineRepo = new HttpNoticeRepository(cache, offlineFetch);
    const fallback = await offlineRepo.listByChoir("c1");
    expect(fallback).toEqual([notice]);
    expect(cache.listByChoir).toHaveBeenCalledWith("c1");
  });
});
