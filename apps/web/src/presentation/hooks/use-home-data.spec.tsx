import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SwrResult, SwrStream } from "@/domain/entities/swr-result";
import {
  cached,
  choirFixture,
  fresh,
  noticeFixture,
  presentationFixture,
  songFixture,
} from "@/test-support/swr-fixtures";

const { execute } = vi.hoisted(() => ({ execute: vi.fn() }));
vi.mock("@/di/container", () => ({ loadCatalogUseCase: { execute } }));
vi.mock("@/presentation/lib/api-client", () => ({ fetchStorageUsage: vi.fn().mockResolvedValue(1024) }));

import { SONG_NEWS_KEY } from "@/presentation/lib/song-news.client";
import { useHomeData } from "./use-home-data";

type Home = {
  choir: ReturnType<typeof choirFixture>;
  presentations: ReturnType<typeof presentationFixture>[];
  songs: ReturnType<typeof songFixture>[];
  notices: ReturnType<typeof noticeFixture>[];
};

function controlled() {
  const queue: Array<SwrResult<Home>> = [];
  let wake: (() => void) | null = null;
  async function* gen(): SwrStream<Home> {
    for (;;) {
      const next = queue.shift();
      if (next) yield next;
      else await new Promise<void>((resolve) => (wake = resolve));
    }
  }
  return {
    gen,
    push(item: SwrResult<Home>) {
      queue.push(item);
      wake?.();
      wake = null;
    },
  };
}

const home = (songs = [songFixture({ id: "A" })]): Home => ({
  choir: choirFixture(),
  presentations: [presentationFixture()],
  songs,
  notices: [noticeFixture({ active: false }), noticeFixture({ id: "n2", active: true, text: "Ativo" })],
});

beforeEach(() => {
  window.localStorage.clear();
  execute.mockReset();
});
afterEach(() => cleanup());

describe("useHomeData", () => {
  it("waits for the verified session before reading", () => {
    execute.mockImplementation(() => controlled().gen());
    const { result } = renderHook(() => useHomeData("chorister", false));
    expect(execute).not.toHaveBeenCalled();
    expect(result.current.state).toEqual({ status: "loading" });
  });

  it("shows the cache and then the network answer, and keeps only published songs for a chorister", async () => {
    const c = controlled();
    execute.mockImplementation(() => c.gen());
    const { result } = renderHook(() => useHomeData("chorister", true));

    act(() =>
      c.push(cached(home([songFixture({ id: "A" }), songFixture({ id: "B", published: false })])))
    );
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    if (result.current.state.status !== "ready") throw new Error("unreachable");
    expect(result.current.state.data.songs.map((s) => s.id)).toEqual(["A"]);
    expect(result.current.state.data.activeNotice?.text).toBe("Ativo");

    act(() => c.push(fresh(home([songFixture({ id: "A" }), songFixture({ id: "C" })]))));
    await waitFor(() => {
      const s = result.current.state;
      expect(s.status === "ready" && s.data.songs.map((x) => x.id)).toEqual(["A", "C"]);
    });
  });

  it("registers the visit only on the network answer (Q14)", async () => {
    const c = controlled();
    execute.mockImplementation(() => c.gen());
    const { result } = renderHook(() => useHomeData("chorister", true));

    act(() => c.push(cached(home())));
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    expect(window.localStorage.getItem(SONG_NEWS_KEY)).toBeNull();

    act(() => c.push(fresh(home([songFixture({ id: "A" }), songFixture({ id: "B" })]))));
    await waitFor(() => expect(window.localStorage.getItem(SONG_NEWS_KEY)).not.toBeNull());
    const stored = JSON.parse(window.localStorage.getItem(SONG_NEWS_KEY) as string);
    expect(stored.knownSongIds).toEqual(["A", "B"]);
  });

  it("does not register the visit twice for the same network answer", async () => {
    const c = controlled();
    execute.mockImplementation(() => c.gen());
    const { result, rerender } = renderHook(() => useHomeData("chorister", true));
    act(() => c.push(fresh(home())));
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    const first = window.localStorage.getItem(SONG_NEWS_KEY);
    rerender();
    rerender();
    expect(window.localStorage.getItem(SONG_NEWS_KEY)).toBe(first);
  });

  it("loads the storage usage for a conductor only", async () => {
    const { fetchStorageUsage } = await import("@/presentation/lib/api-client");
    const c = controlled();
    execute.mockImplementation(() => c.gen());
    const { result } = renderHook(() => useHomeData("conductor", true));
    act(() => c.push(fresh(home())));
    await waitFor(() => {
      const s = result.current.state;
      expect(s.status === "ready" && s.data.storageBytes).toBe(1024);
    });
    expect(fetchStorageUsage).toHaveBeenCalled();
  });

  it("goes to error without cache when the read fails", async () => {
    execute.mockImplementation(async function* () {
      throw new Error("down");
    });
    const { result } = renderHook(() => useHomeData("chorister", true));
    await waitFor(() => expect(result.current.state).toEqual({ status: "error" }));
  });
});
