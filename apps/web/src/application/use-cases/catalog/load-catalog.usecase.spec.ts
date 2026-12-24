import { describe, expect, it, vi } from "vitest";
import type { IChoirRepository } from "@/domain/interfaces/ichoir.repository";
import type { INoticeRepository } from "@/domain/interfaces/inotice.repository";
import type { IPresentationRepository } from "@/domain/interfaces/ipresentation.repository";
import type { ISongRepository } from "@/domain/interfaces/isong.repository";
import {
  cached,
  choirFixture,
  collect,
  fresh,
  noticeFixture,
  presentationFixture,
  songFixture,
  streamOf,
} from "@/test-support/swr-fixtures";
import type { SwrStream } from "@/domain/entities/swr-result";
import { LoadCatalogUseCase } from "./load-catalog.usecase";

function repos() {
  const choirRepo = { get: vi.fn(() => streamOf(cached(choirFixture()))), update: vi.fn() } satisfies IChoirRepository;
  const presentationRepo = {
    list: vi.fn(() => streamOf(cached([presentationFixture()]))),
    save: vi.fn(),
    delete: vi.fn(),
  } satisfies IPresentationRepository;
  const songRepo = { list: vi.fn(() => streamOf(cached([songFixture()]))), save: vi.fn() } satisfies ISongRepository;
  const noticeRepo = {
    list: vi.fn(() => streamOf(cached([noticeFixture()]))),
    save: vi.fn(),
    delete: vi.fn(),
  } satisfies INoticeRepository;
  return { choirRepo, presentationRepo, songRepo, noticeRepo };
}

function build(r = repos()) {
  return {
    r,
    useCase: new LoadCatalogUseCase(r.choirRepo, r.presentationRepo, r.songRepo, r.noticeRepo),
  };
}

describe("LoadCatalogUseCase", () => {
  it("reads only what the screen asks for", async () => {
    const { r, useCase } = build();
    const [result] = await collect(useCase.execute({ presentations: true, songs: true }));
    expect(Object.keys(result.data).sort()).toEqual(["presentations", "songs"]);
    expect(r.choirRepo.get).not.toHaveBeenCalled();
    expect(r.noticeRepo.list).not.toHaveBeenCalled();
  });

  it("passes the song options to the repository (trash)", async () => {
    const { r, useCase } = build();
    await collect(useCase.execute({ songs: { trashOnly: true } }));
    expect(r.songRepo.list).toHaveBeenCalledWith({ trashOnly: true });
  });

  it("types the result by the request", async () => {
    const { useCase } = build();
    const [result] = await collect(useCase.execute({ choir: true, songs: true }));
    expect(result.data.choir.slug).toBe("default");
    expect(result.data.songs[0].title).toBe("Hino Novo");
  });

  it("emits the cache and then the network", async () => {
    const { r, useCase } = build();
    r.songRepo.list.mockReturnValue(streamOf(cached([songFixture({ id: "old" })]), fresh([songFixture({ id: "new" })])));
    const results = await collect(useCase.execute({ songs: true }));
    expect(results.map((x) => [x.source, x.data.songs[0].id])).toEqual([
      ["cache", "old"],
      ["network", "new"],
    ]);
  });

  it("falls back to an empty list for an optional list that fails", async () => {
    const { r, useCase } = build();
    r.noticeRepo.list.mockReturnValue(
      (async function* (): SwrStream<ReturnType<typeof noticeFixture>[]> {
        throw new Error("down");
      })()
    );
    const results = await collect(useCase.execute({ presentations: true, notices: true, optional: ["notices"] }));
    expect(results.at(-1)?.data.notices).toEqual([]);
    expect(results.at(-1)?.data.presentations).toHaveLength(1);
  });

  it("fails when a required list fails", async () => {
    const { r, useCase } = build();
    r.songRepo.list.mockReturnValue(
      (async function* (): SwrStream<ReturnType<typeof songFixture>[]> {
        throw new Error("down");
      })()
    );
    await expect(collect(useCase.execute({ songs: true }))).rejects.toThrow("down");
  });
});
