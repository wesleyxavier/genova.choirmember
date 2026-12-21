// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SONG_FILES_CACHE } from "@/domain/constants/offline.constants";
import { clearDownloadUrlCache } from "./api-client";
import { syncChoristerFiles } from "./offline-files.client";

class FakeCache {
  readonly entries = new Map<string, Response>();
  quotaFull = false;

  async match(key: string | Request): Promise<Response | undefined> {
    return this.entries.get(typeof key === "string" ? key : new URL(key.url).pathname)?.clone();
  }

  async put(key: string, response: Response): Promise<void> {
    if (this.quotaFull) throw new DOMException("full", "QuotaExceededError");
    this.entries.set(key, response);
  }

  async keys(): Promise<Request[]> {
    return [...this.entries.keys()].map((key) => new Request(`https://coral.example${key}`));
  }

  async delete(key: string | Request): Promise<boolean> {
    return this.entries.delete(typeof key === "string" ? key : new URL(key.url).pathname);
  }
}

const songsPayload = {
  songs: [
    {
      id: "s1",
      files: [
        { storageKey: "aaa", active: true },
        { storageKey: "bbb", active: true },
        { storageKey: "old", active: false },
      ],
    },
  ],
};

let cache: FakeCache;
let requested: string[];

function install(fetchImpl?: (url: string) => Promise<Response>) {
  requested = [];
  const defaultFetch = async (url: string) => {
    if (url.startsWith("/api/songs")) return new Response(JSON.stringify(songsPayload));
    if (url.endsWith("/url")) {
      const key = url.replace("/api/files/", "").replace("/url", "");
      return new Response(
        JSON.stringify({
          url: `https://blob.local/blob/${key}?sig=ok`,
          expiresAt: new Date(Date.now() + 300_000).toISOString(),
        })
      );
    }
    return new Response(`bytes of ${url}`, { status: 200 });
  };
  vi.stubGlobal("window", { caches: {} });
  vi.stubGlobal("navigator", { onLine: true });
  vi.stubGlobal("caches", { open: async () => cache });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string) => {
      requested.push(input);
      return (fetchImpl ?? defaultFetch)(input);
    })
  );
}

beforeEach(() => {
  cache = new FakeCache();
  clearDownloadUrlCache();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("syncChoristerFiles (direct Blob URLs)", () => {
  it("requests signed URLs and saves complete files under synthetic /api/files/:key cache keys", async () => {
    install();

    const result = await syncChoristerFiles();

    expect(result.quotaExceeded).toBe(false);
    expect([...cache.entries.keys()].sort()).toEqual(["/api/files/aaa", "/api/files/bbb"]);
    expect(requested).toContain("/api/files/aaa/url");
    expect(requested).toContain("https://blob.local/blob/aaa?sig=ok");
    expect(SONG_FILES_CACHE).toBe("choir-song-files");
  });

  it("drops saved files of songs that are no longer active", async () => {
    install();
    cache.entries.set("/api/files/gone", new Response("old"));

    await syncChoristerFiles();

    expect(cache.entries.has("/api/files/gone")).toBe(false);
  });

  it("does not store a partial (206) or failed answer", async () => {
    install(async (url) => {
      if (url.startsWith("/api/songs")) return new Response(JSON.stringify(songsPayload));
      if (url.endsWith("/url")) {
        return new Response(
          JSON.stringify({
            url: `https://blob.local/blob/x?sig=ok`,
            expiresAt: new Date(Date.now() + 300_000).toISOString(),
          })
        );
      }
      return new Response("partial", { status: 206 });
    });

    await syncChoristerFiles();

    expect(cache.entries.size).toBe(0);
  });

  it("reports a quota error without throwing", async () => {
    install();
    cache.quotaFull = true;

    await expect(syncChoristerFiles()).resolves.toEqual({ quotaExceeded: true });
  });

  it("does nothing while offline", async () => {
    install();
    vi.stubGlobal("navigator", { onLine: false });

    const result = await syncChoristerFiles();

    expect(result.quotaExceeded).toBe(false);
    expect(requested).toEqual([]);
  });
});
