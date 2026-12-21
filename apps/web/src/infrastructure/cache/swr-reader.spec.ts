import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OPEN_PIN_MODAL_EVENT } from "@/domain/constants/session.constants";
import { getSnapshot, replaceSnapshot } from "@/infrastructure/db/snapshot-store";
import { resetChoirDb } from "@/infrastructure/db/test-db";
import { UnauthorizedSessionError } from "@/infrastructure/http/unauthorized";
import { refreshStatusStore } from "./refresh-status.store";
import { screenUpdatedStore } from "./screen-updated.store";
import { type SwrResult, readSwr } from "./swr-reader";

interface Song {
  id: string;
}

const KEY = "conductor:songs:";
const NOW = 1_000_000;
const parse = (body: unknown): Song[] => {
  const songs = (body as { songs?: unknown }).songs;
  if (!Array.isArray(songs)) throw new Error("Invalid songs payload");
  return songs as Song[];
};

function songsResponse(ids: string[], status = 200): Response {
  return new Response(JSON.stringify({ songs: ids.map((id) => ({ id })) }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function collect<T>(gen: AsyncGenerator<SwrResult<T>>): Promise<SwrResult<T>[]> {
  const out: SwrResult<T>[] = [];
  for await (const item of gen) out.push(item);
  return out;
}

beforeEach(() => {
  refreshStatusStore.reset();
  screenUpdatedStore.reset();
});

afterEach(async () => {
  await resetChoirDb();
  vi.restoreAllMocks();
});

describe("readSwr: with a stale snapshot (UC-01)", () => {
  it("yields the cache first, then calls fetch once with no-store", async () => {
    await replaceSnapshot(KEY, [{ id: "A" }, { id: "B" }], NOW - 31_000);
    const fetcher = vi.fn().mockResolvedValue(songsResponse(["A", "B", "D"]));

    const gen = readSwr(KEY, fetcher, { parse, now: () => NOW });
    const first = await gen.next();
    expect(first.value).toMatchObject({ source: "cache", data: [{ id: "A" }, { id: "B" }] });
    expect(fetcher).not.toHaveBeenCalled();

    const second = await gen.next();
    expect(second.value).toMatchObject({
      source: "network",
      changed: true,
      data: [{ id: "A" }, { id: "B" }, { id: "D" }],
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith({ cache: "no-store" });
    expect((await getSnapshot(KEY))?.savedAt).toBe(NOW);
  });

  it("revalidates at 30.001 s", async () => {
    await replaceSnapshot(KEY, [{ id: "A" }], NOW - 30_001);
    const fetcher = vi.fn().mockResolvedValue(songsResponse(["A"]));
    await collect(readSwr(KEY, fetcher, { parse, now: () => NOW }));
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it.each([10_000, 30_000])("does not call fetch when the snapshot is %i ms old", async (age) => {
    await replaceSnapshot(KEY, [{ id: "A" }], NOW - age);
    const fetcher = vi.fn();
    const results = await collect(readSwr(KEY, fetcher, { parse, now: () => NOW }));
    expect(results).toHaveLength(1);
    expect(results[0].source).toBe("cache");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("writes only the timestamp and reports no change when the data is equal", async () => {
    const cachedData = [{ id: "A" }, { id: "B" }];
    await replaceSnapshot(KEY, cachedData, NOW - 31_000);
    const fetcher = vi.fn().mockResolvedValue(songsResponse(["A", "B"]));

    const results = await collect(readSwr(KEY, fetcher, { parse, now: () => NOW }));
    expect(results.map((r) => r.source)).toEqual(["cache", "network"]);
    expect(results[1].changed).toBe(false);
    expect(results[1].data).toBe(results[0].data);
    expect(await getSnapshot(KEY)).toEqual({ key: KEY, data: cachedData, savedAt: NOW });
  });

  it("removes items the server no longer returns (UC-03)", async () => {
    await replaceSnapshot(KEY, [{ id: "A" }, { id: "B" }, { id: "C" }], NOW - 31_000);
    const fetcher = vi.fn().mockResolvedValue(songsResponse(["A", "C"]));
    await collect(readSwr(KEY, fetcher, { parse, now: () => NOW }));
    expect((await getSnapshot<Song[]>(KEY))?.data).toEqual([{ id: "A" }, { id: "C" }]);
  });
});

describe("readSwr: without a snapshot (UC-02)", () => {
  it("fetches once with no-store and saves the snapshot with the current time", async () => {
    const fetcher = vi.fn().mockResolvedValue(songsResponse(["A"]));
    const results = await collect(readSwr(KEY, fetcher, { parse, now: () => NOW }));
    expect(results).toEqual([{ source: "network", changed: true, data: [{ id: "A" }] }]);
    expect(fetcher).toHaveBeenCalledWith({ cache: "no-store" });
    expect(await getSnapshot(KEY)).toEqual({ key: KEY, data: [{ id: "A" }], savedAt: NOW });
  });

  it("treats a snapshot of another query as no cache", async () => {
    await replaceSnapshot("conductor:songs:trashOnly=true", [{ id: "T" }], NOW);
    const fetcher = vi.fn().mockResolvedValue(songsResponse(["A"]));
    const results = await collect(readSwr(KEY, fetcher, { parse, now: () => NOW }));
    expect(results.map((r) => r.source)).toEqual(["network"]);
  });

  it("saves an empty snapshot, and a fresh empty snapshot counts as cache", async () => {
    const fetcher = vi.fn().mockResolvedValue(songsResponse([]));
    await collect(readSwr(KEY, fetcher, { parse, now: () => NOW }));
    expect((await getSnapshot(KEY))?.data).toEqual([]);

    const fetcher2 = vi.fn();
    const results = await collect(readSwr(KEY, fetcher2, { parse, now: () => NOW + 5_000 }));
    expect(results.map((r) => r.source)).toEqual(["cache"]);
    expect(fetcher2).not.toHaveBeenCalled();
  });

  it("throws and saves nothing when fetch rejects", async () => {
    const fetcher = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(collect(readSwr(KEY, fetcher, { parse, now: () => NOW }))).rejects.toThrow("Failed to fetch");
    expect(await getSnapshot(KEY)).toBeUndefined();
  });

  it("throws and saves nothing on HTTP 500", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("boom", { status: 500 }));
    await expect(collect(readSwr(KEY, fetcher, { parse, now: () => NOW }))).rejects.toThrow("HTTP 500");
    expect(await getSnapshot(KEY)).toBeUndefined();
  });

  it("rejects a response with the wrong shape and saves nothing", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ nope: 1 }), { status: 200 }));
    await expect(collect(readSwr(KEY, fetcher, { parse, now: () => NOW }))).rejects.toThrow("Invalid songs payload");
    expect(await getSnapshot(KEY)).toBeUndefined();
  });
});

describe("readSwr: failures with a snapshot (UC-04)", () => {
  it("keeps the snapshot and does not throw on a network failure", async () => {
    await replaceSnapshot(KEY, [{ id: "A" }], NOW - 31_000);
    const fetcher = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    const results = await collect(readSwr(KEY, fetcher, { parse, now: () => NOW }));
    expect(results.map((r) => r.source)).toEqual(["cache"]);
    expect(await getSnapshot(KEY)).toEqual({ key: KEY, data: [{ id: "A" }], savedAt: NOW - 31_000 });
  });

  it("keeps the snapshot and does not renew the timestamp on HTTP 500", async () => {
    await replaceSnapshot(KEY, [{ id: "A" }], NOW - 31_000);
    const fetcher = vi.fn().mockResolvedValue(new Response("boom", { status: 500 }));
    await collect(readSwr(KEY, fetcher, { parse, now: () => NOW }));
    expect((await getSnapshot(KEY))?.savedAt).toBe(NOW - 31_000);
  });

  it("opens the PIN modal and keeps the snapshot on 401", async () => {
    await replaceSnapshot(KEY, [{ id: "A" }], NOW - 31_000);
    const listener = vi.fn();
    window.addEventListener(OPEN_PIN_MODAL_EVENT, listener);
    const fetcher = vi.fn().mockResolvedValue(new Response("{}", { status: 401 }));
    const results = await collect(readSwr(KEY, fetcher, { parse, now: () => NOW }));
    window.removeEventListener(OPEN_PIN_MODAL_EVENT, listener);

    expect(results.map((r) => r.source)).toEqual(["cache"]);
    expect(listener).toHaveBeenCalledTimes(1);
    expect((await getSnapshot(KEY))?.savedAt).toBe(NOW - 31_000);
  });

  it("opens the PIN modal and throws UnauthorizedSessionError on 401 without a snapshot", async () => {
    const listener = vi.fn();
    window.addEventListener(OPEN_PIN_MODAL_EVENT, listener);
    const fetcher = vi.fn().mockResolvedValue(new Response("{}", { status: 401 }));
    await expect(collect(readSwr(KEY, fetcher, { parse, now: () => NOW }))).rejects.toBeInstanceOf(
      UnauthorizedSessionError
    );
    window.removeEventListener(OPEN_PIN_MODAL_EVENT, listener);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe("readSwr: refresh status and concurrency", () => {
  it("counts the revalidation in flight and releases it at the end", async () => {
    await replaceSnapshot(KEY, [{ id: "A" }], NOW - 31_000);
    let release!: (response: Response) => void;
    const fetcher = vi.fn().mockReturnValue(new Promise<Response>((resolve) => (release = resolve)));

    const gen = readSwr(KEY, fetcher, { parse, now: () => NOW });
    await gen.next();
    const pending = gen.next();
    await vi.waitFor(() => expect(refreshStatusStore.getSnapshot()).toBe(1));
    release(songsResponse(["A"]));
    await pending;
    await gen.next();
    expect(refreshStatusStore.getSnapshot()).toBe(0);
  });

  it("does not count when the snapshot is fresh", async () => {
    await replaceSnapshot(KEY, [{ id: "A" }], NOW - 1_000);
    const seen: number[] = [];
    const unsubscribe = refreshStatusStore.subscribe(() => seen.push(refreshStatusStore.getSnapshot()));
    await collect(readSwr(KEY, vi.fn(), { parse, now: () => NOW }));
    unsubscribe();
    expect(seen).toEqual([]);
  });

  it("releases the counter when the request fails", async () => {
    const fetcher = vi.fn().mockRejectedValue(new Error("down"));
    await expect(collect(readSwr(KEY, fetcher, { parse, now: () => NOW }))).rejects.toThrow("down");
    expect(refreshStatusStore.getSnapshot()).toBe(0);
  });

  it("merges identical in-flight reads into one request", async () => {
    let release!: (response: Response) => void;
    const fetcher = vi.fn().mockReturnValue(new Promise<Response>((resolve) => (release = resolve)));

    const a = collect(readSwr(KEY, fetcher, { parse, now: () => NOW }));
    const b = collect(readSwr(KEY, fetcher, { parse, now: () => NOW }));
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
    release(songsResponse(["A"]));
    const [ra, rb] = await Promise.all([a, b]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(ra[0].data).toEqual([{ id: "A" }]);
    expect(rb[0].data).toEqual([{ id: "A" }]);
  });

  it("still saves the snapshot when the consumer leaves before the response", async () => {
    await replaceSnapshot(KEY, [{ id: "A" }], NOW - 31_000);
    let release!: (response: Response) => void;
    const fetcher = vi.fn().mockReturnValue(new Promise<Response>((resolve) => (release = resolve)));

    const gen = readSwr(KEY, fetcher, { parse, now: () => NOW });
    await gen.next();
    const pending = gen.next();
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
    const returned = gen.return();
    release(songsResponse(["A", "Z"]));
    await Promise.all([pending, returned]);
    await vi.waitFor(async () => expect((await getSnapshot<Song[]>(KEY))?.data).toEqual([{ id: "A" }, { id: "Z" }]));
    expect(refreshStatusStore.getSnapshot()).toBe(0);
  });
});

describe("readSwr: IndexedDB problems", () => {
  it("falls back to the network when the snapshot store cannot be read", async () => {
    const mod = await import("@/infrastructure/db/snapshot-store");
    vi.spyOn(mod, "getSnapshot").mockRejectedValue(new Error("blocked"));
    const fetcher = vi.fn().mockResolvedValue(songsResponse(["A"]));
    const results = await collect(readSwr(KEY, fetcher, { parse, now: () => NOW }));
    expect(results.map((r) => r.source)).toEqual(["network"]);
  });

  it("still yields the network result when the snapshot write fails", async () => {
    const mod = await import("@/infrastructure/db/snapshot-store");
    vi.spyOn(mod, "replaceSnapshot").mockRejectedValue(new Error("quota"));
    const fetcher = vi.fn().mockResolvedValue(songsResponse(["A"]));
    const results = await collect(readSwr(KEY, fetcher, { parse, now: () => NOW }));
    expect(results[0]).toMatchObject({ source: "network", data: [{ id: "A" }] });
  });
});

describe("readSwr: screen updated event", () => {
  it("notifies when the network answers a screen that showed the cache", async () => {
    await replaceSnapshot(KEY, [{ id: "A" }], NOW - 31_000);
    const fetcher = vi.fn().mockResolvedValue(songsResponse(["A", "B"]));
    await collect(readSwr(KEY, fetcher, { parse, now: () => NOW }));
    expect(screenUpdatedStore.getSnapshot()).toBe(1);
  });

  it("notifies also when the answer equals the cache", async () => {
    await replaceSnapshot(KEY, [{ id: "A" }], NOW - 31_000);
    const fetcher = vi.fn().mockResolvedValue(songsResponse(["A"]));
    await collect(readSwr(KEY, fetcher, { parse, now: () => NOW }));
    expect(screenUpdatedStore.getSnapshot()).toBe(1);
  });

  it("does not notify on the first access (no cache)", async () => {
    const fetcher = vi.fn().mockResolvedValue(songsResponse(["A"]));
    await collect(readSwr(KEY, fetcher, { parse, now: () => NOW }));
    expect(screenUpdatedStore.getSnapshot()).toBe(0);
  });

  it("does not notify when the cache is fresh (no request)", async () => {
    await replaceSnapshot(KEY, [{ id: "A" }], NOW - 1_000);
    const fetcher = vi.fn();
    await collect(readSwr(KEY, fetcher, { parse, now: () => NOW }));
    expect(screenUpdatedStore.getSnapshot()).toBe(0);
  });

  it("does not notify when the request fails", async () => {
    await replaceSnapshot(KEY, [{ id: "A" }], NOW - 31_000);
    const fetcher = vi.fn().mockRejectedValue(new TypeError("offline"));
    await collect(readSwr(KEY, fetcher, { parse, now: () => NOW }));
    expect(screenUpdatedStore.getSnapshot()).toBe(0);
  });
});
