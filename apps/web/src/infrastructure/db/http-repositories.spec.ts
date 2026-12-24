import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OPEN_PIN_MODAL_EVENT } from "@/domain/constants/session.constants";
import type { SnapshotView } from "@/domain/entities/swr-result";
import { UnauthorizedSessionError } from "@/infrastructure/http/unauthorized";
import {
  choirFixture,
  collect,
  jsonResponse,
  noticeFixture,
  presentationFixture,
  songFixture,
} from "@/test-support/swr-fixtures";
import { HttpChoirRepository } from "./http-choir.repository";
import { HttpNoticeRepository } from "./http-notice.repository";
import { HttpPresentationRepository } from "./http-presentation.repository";
import { HttpSongRepository } from "./http-song.repository";
import { getSnapshot, replaceSnapshot } from "./snapshot-store";
import { resetChoirDb } from "./test-db";

// Bodies copied from the `json!` envelopes of the Rust handlers.
const songsBody = { songs: [songFixture({ id: "A" }), songFixture({ id: "B" })] };

function setup(view: SnapshotView = "conductor") {
  const fetchFn = vi.fn<typeof fetch>();
  const deps = { fetchFn, getView: () => view };
  return { fetchFn, deps };
}

afterEach(async () => {
  await resetChoirDb();
});

describe("HttpSongRepository.list", () => {
  it("reads the { songs } envelope with cache: no-store and saves the snapshot", async () => {
    const { fetchFn, deps } = setup();
    fetchFn.mockImplementation(async () => jsonResponse(songsBody));

    const results = await collect(new HttpSongRepository(deps).list());

    expect(results).toHaveLength(1);
    expect(results[0].data.map((s) => s.id)).toEqual(["A", "B"]);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledWith("/api/songs", { cache: "no-store" });
    expect((await getSnapshot("conductor:songs:"))?.data).toEqual(songsBody.songs);
  });

  it("sends trashOnly and includeTrash as query params and keeps separate snapshots", async () => {
    const { fetchFn, deps } = setup();
    fetchFn.mockImplementation(async () => jsonResponse({ songs: [] }));
    const repo = new HttpSongRepository(deps);

    await collect(repo.list({ trashOnly: true }));
    await collect(repo.list({ includeTrash: true }));

    expect(fetchFn).toHaveBeenNthCalledWith(1, "/api/songs?trashOnly=true", { cache: "no-store" });
    expect(fetchFn).toHaveBeenNthCalledWith(2, "/api/songs?includeTrash=true", { cache: "no-store" });
    expect(await getSnapshot("conductor:songs:trashOnly=true")).toBeDefined();
    expect(await getSnapshot("conductor:songs:includeTrash=true")).toBeDefined();
    expect(await getSnapshot("conductor:songs:")).toBeUndefined();
  });

  it("does not send false options and shares the plain snapshot key", async () => {
    const { fetchFn, deps } = setup();
    fetchFn.mockImplementation(async () => jsonResponse({ songs: [] }));
    await collect(new HttpSongRepository(deps).list({ includeTrash: false }));
    expect(fetchFn).toHaveBeenCalledWith("/api/songs", { cache: "no-store" });
    expect(await getSnapshot("conductor:songs:")).toBeDefined();
  });

  it("keeps a snapshot per view", async () => {
    const conductor = setup("conductor");
    conductor.fetchFn.mockImplementation(async () => jsonResponse({ songs: [songFixture({ id: "draft" })] }));
    await collect(new HttpSongRepository(conductor.deps).list());

    const chorister = setup("chorister");
    chorister.fetchFn.mockImplementation(async () => jsonResponse({ songs: [songFixture({ id: "pub" })] }));
    const results = await collect(new HttpSongRepository(chorister.deps).list());

    // The chorister view never reads the conductor snapshot.
    expect(results.map((r) => r.source)).toEqual(["network"]);
    expect(results[0].data[0].id).toBe("pub");
    expect((await getSnapshot<unknown[]>("conductor:songs:"))?.data).toHaveLength(1);
    expect((await getSnapshot<{ id: string }[]>("chorister:songs:"))?.data[0].id).toBe("pub");
  });

  it("uses the chorister view for audience=chorister even in a conductor session", async () => {
    const { fetchFn, deps } = setup("conductor");
    fetchFn.mockImplementation(async () => jsonResponse({ songs: [] }));
    await collect(new HttpSongRepository(deps).list({ audience: "chorister", onlyActive: true }));
    expect(fetchFn).toHaveBeenCalledWith("/api/songs?audience=chorister&onlyActive=true", { cache: "no-store" });
    expect(await getSnapshot("chorister:songs:audience=chorister&onlyActive=true")).toBeDefined();
  });

  it("serves the cache first and revalidates a stale snapshot", async () => {
    const { fetchFn, deps } = setup();
    await replaceSnapshot("conductor:songs:", [songFixture({ id: "old" })], Date.now() - 60_000);
    fetchFn.mockImplementation(async () => jsonResponse(songsBody));

    const results = await collect(new HttpSongRepository(deps).list());
    expect(results.map((r) => r.source)).toEqual(["cache", "network"]);
    expect(results[1].data.map((s) => s.id)).toEqual(["A", "B"]);
  });

  it("rejects an array body (the old, wrong contract)", async () => {
    const { fetchFn, deps } = setup();
    fetchFn.mockImplementation(async () => jsonResponse([songFixture()]));
    await expect(collect(new HttpSongRepository(deps).list())).rejects.toThrow('"songs" must be a list');
    expect(await getSnapshot("conductor:songs:")).toBeUndefined();
  });

  it("throws on HTTP 500 without cache", async () => {
    const { fetchFn, deps } = setup();
    fetchFn.mockImplementation(async () => jsonResponse({ error: "boom" }, 500));
    await expect(collect(new HttpSongRepository(deps).list())).rejects.toThrow("HTTP 500");
  });

  it("opens the PIN modal on 401", async () => {
    const { fetchFn, deps } = setup();
    fetchFn.mockImplementation(async () => jsonResponse({}, 401));
    const listener = vi.fn();
    window.addEventListener(OPEN_PIN_MODAL_EVENT, listener);
    await expect(collect(new HttpSongRepository(deps).list())).rejects.toBeInstanceOf(UnauthorizedSessionError);
    window.removeEventListener(OPEN_PIN_MODAL_EVENT, listener);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe("HttpSongRepository.save", () => {
  it("POSTs to /api/songs and returns the { song } of the envelope", async () => {
    const { fetchFn, deps } = setup();
    const saved = songFixture({ id: "new", title: "Novo" });
    fetchFn.mockImplementation(async () => jsonResponse({ song: saved }, 201));

    const result = await new HttpSongRepository(deps).save({ title: "Novo", presentationId: "p1" });

    expect(result).toEqual(saved);
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe("/api/songs");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(init?.body as string)).toEqual({ title: "Novo", presentationId: "p1" });
  });

  it("throws the API error message", async () => {
    const { fetchFn, deps } = setup();
    fetchFn.mockImplementation(async () => jsonResponse({ error: "title is required" }, 400));
    await expect(new HttpSongRepository(deps).save({ title: "" })).rejects.toThrow("title is required");
  });

  it("opens the PIN modal on 401", async () => {
    const { fetchFn, deps } = setup();
    fetchFn.mockImplementation(async () => jsonResponse({}, 401));
    await expect(new HttpSongRepository(deps).save({ title: "x" })).rejects.toBeInstanceOf(UnauthorizedSessionError);
  });
});

describe("HttpPresentationRepository", () => {
  it("reads the { presentations } envelope", async () => {
    const { fetchFn, deps } = setup();
    fetchFn.mockImplementation(async () => jsonResponse({ presentations: [presentationFixture()] }));
    const results = await collect(new HttpPresentationRepository(deps).list());
    expect(results[0].data[0].id).toBe("p1");
    expect(fetchFn).toHaveBeenCalledWith("/api/presentations", { cache: "no-store" });
    expect(await getSnapshot("conductor:presentations:")).toBeDefined();
  });

  it("POSTs to save and DELETEs by ?id= (no PUT)", async () => {
    const { fetchFn, deps } = setup();
    const repo = new HttpPresentationRepository(deps);
    fetchFn.mockResolvedValueOnce(jsonResponse({ presentation: presentationFixture() }, 201));
    await repo.save({ name: "Culto" });
    expect(fetchFn.mock.calls[0][0]).toBe("/api/presentations");
    expect(fetchFn.mock.calls[0][1]?.method).toBe("POST");

    fetchFn.mockResolvedValueOnce(jsonResponse({ ok: true }));
    await repo.delete("p 1");
    expect(fetchFn.mock.calls[1][0]).toBe("/api/presentations?id=p%201");
    expect(fetchFn.mock.calls[1][1]?.method).toBe("DELETE");
  });
});

describe("HttpNoticeRepository", () => {
  it("reads the { notices } envelope", async () => {
    const { fetchFn, deps } = setup();
    fetchFn.mockImplementation(async () => jsonResponse({ notices: [noticeFixture()] }));
    const results = await collect(new HttpNoticeRepository(deps).list());
    expect(results[0].data[0].text).toBe("Ensaio quinta");
    expect(fetchFn).toHaveBeenCalledWith("/api/notices", { cache: "no-store" });
    expect(await getSnapshot("conductor:notices:")).toBeDefined();
  });

  it("POSTs to save and DELETEs by ?id=", async () => {
    const { fetchFn, deps } = setup();
    const repo = new HttpNoticeRepository(deps);
    fetchFn.mockResolvedValueOnce(jsonResponse({ notice: noticeFixture() }, 201));
    expect((await repo.save({ text: "Ensaio quinta" })).id).toBe("n1");
    expect(fetchFn.mock.calls[0][1]?.method).toBe("POST");

    fetchFn.mockResolvedValueOnce(jsonResponse({ ok: true }));
    await repo.delete("n1");
    expect(fetchFn.mock.calls[1][0]).toBe("/api/notices?id=n1");
    expect(fetchFn.mock.calls[1][1]?.method).toBe("DELETE");
  });
});

describe("HttpChoirRepository", () => {
  it("reads the { choir } envelope", async () => {
    const { fetchFn, deps } = setup();
    fetchFn.mockImplementation(async () => jsonResponse({ choir: choirFixture() }));
    const results = await collect(new HttpChoirRepository(deps).get());
    expect(results[0].data.slug).toBe("default");
    expect(fetchFn).toHaveBeenCalledWith("/api/choir", { cache: "no-store" });
    expect(await getSnapshot("conductor:choir:")).toBeDefined();
  });

  it("rejects a bare choir body", async () => {
    const { fetchFn, deps } = setup();
    fetchFn.mockImplementation(async () => jsonResponse(choirFixture()));
    await expect(collect(new HttpChoirRepository(deps).get())).rejects.toThrow('"choir" must be an object');
  });

  it("POSTs the profile patch to /api/choir", async () => {
    const { fetchFn, deps } = setup();
    fetchFn.mockImplementation(async () => jsonResponse({ choir: choirFixture({ name: "Novo" }) }));
    const choir = await new HttpChoirRepository(deps).update({ name: "Novo" });
    expect(choir.name).toBe("Novo");
    expect(fetchFn.mock.calls[0][0]).toBe("/api/choir");
    expect(fetchFn.mock.calls[0][1]?.method).toBe("POST");
  });
});

describe("guard: HTTP cache (Q11)", () => {
  it("every read repository calls fetch with cache: no-store", async () => {
    const { fetchFn, deps } = setup();
    fetchFn.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("songs")) return jsonResponse({ songs: [] });
      if (url.includes("presentations")) return jsonResponse({ presentations: [] });
      if (url.includes("notices")) return jsonResponse({ notices: [] });
      return jsonResponse({ choir: choirFixture() });
    });

    await collect(new HttpSongRepository(deps).list());
    await collect(new HttpPresentationRepository(deps).list());
    await collect(new HttpNoticeRepository(deps).list());
    await collect(new HttpChoirRepository(deps).get());

    expect(fetchFn).toHaveBeenCalledTimes(4);
    for (const call of fetchFn.mock.calls) expect(call[1]).toEqual({ cache: "no-store" });
  });
});
