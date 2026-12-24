import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SwrResult, SwrStream } from "@/domain/entities/swr-result";
import { cached, fresh } from "@/test-support/swr-fixtures";
import { useSwr } from "./use-swr";

afterEach(() => cleanup());

/** A stream the test drives by hand. */
function controlled<T>() {
  const queue: Array<SwrResult<T> | { error: unknown } | "end"> = [];
  let wake: (() => void) | null = null;
  const returned = vi.fn();
  async function* gen(): SwrStream<T> {
    try {
      for (;;) {
        const next = queue.shift();
        if (next === "end") return;
        if (next) {
          if ("error" in next) throw next.error;
          yield next;
          continue;
        }
        await new Promise<void>((resolve) => (wake = resolve));
      }
    } finally {
      returned();
    }
  }
  const push = (item: SwrResult<T> | { error: unknown } | "end") => {
    queue.push(item);
    wake?.();
    wake = null;
  };
  return { open: () => gen(), returned, push };
}

describe("useSwr", () => {
  it("starts in loading, shows the cache, then replaces it with the network answer", async () => {
    const c = controlled<string>();
    const { result } = renderHook(() => useSwr(c.open, "k"));
    expect(result.current.state).toEqual({ status: "loading" });

    act(() => c.push(cached("old")));
    await waitFor(() => expect(result.current.state).toEqual({ status: "ready", data: "old", source: "cache" }));

    act(() => c.push(fresh("new")));
    await waitFor(() => expect(result.current.state).toEqual({ status: "ready", data: "new", source: "network" }));
  });

  it("never returns to loading after the first value", async () => {
    const c = controlled<string>();
    const seen: string[] = [];
    const { result } = renderHook(() => {
      const value = useSwr(c.open, "k");
      seen.push(value.state.status);
      return value;
    });
    act(() => c.push(cached("old")));
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    act(() => c.push(fresh("new")));
    await waitFor(() => expect(result.current.state).toMatchObject({ data: "new" }));
    expect(seen.slice(seen.indexOf("ready")).includes("loading")).toBe(false);
  });

  it("goes to error when the stream throws", async () => {
    const c = controlled<string>();
    const { result } = renderHook(() => useSwr(c.open, "k"));
    const boom = new Error("down");
    act(() => c.push({ error: boom }));
    await waitFor(() => expect(result.current.state).toEqual({ status: "error", error: boom }));
  });

  it("does not read when disabled", () => {
    const open = vi.fn();
    const { result } = renderHook(() => useSwr(open, "k", false));
    expect(open).not.toHaveBeenCalled();
    expect(result.current.state).toEqual({ status: "loading" });
  });

  it("closes the stream on unmount and ignores late values", async () => {
    const c = controlled<string>();
    const { result, unmount } = renderHook(() => useSwr(c.open, "k"));
    act(() => c.push(cached("a")));
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    unmount();
    act(() => c.push(fresh("late")));
    await waitFor(() => expect(c.returned).toHaveBeenCalled());
  });

  it("starts from loading when the key changes", async () => {
    const c = controlled<string>();
    const { result, rerender } = renderHook(({ k }) => useSwr(c.open, k), { initialProps: { k: "a" } });
    act(() => c.push(cached("a-data")));
    await waitFor(() => expect(result.current.state.status).toBe("ready"));
    rerender({ k: "b" });
    expect(result.current.state).toEqual({ status: "loading" });
  });

  it("reload opens the stream again and keeps the data on screen", async () => {
    const c = controlled<string>();
    const open = vi.fn(c.open);
    const { result } = renderHook(() => useSwr(open, "k"));
    act(() => c.push(cached("a")));
    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    act(() => result.current.reload());
    expect(result.current.state).toMatchObject({ status: "ready", data: "a" });
    await waitFor(() => expect(open).toHaveBeenCalledTimes(2));
  });

  it("reload after an error goes back to loading", async () => {
    const c = controlled<string>();
    const { result } = renderHook(() => useSwr(c.open, "k"));
    act(() => c.push({ error: new Error("down") }));
    await waitFor(() => expect(result.current.state.status).toBe("error"));
    act(() => result.current.reload());
    expect(result.current.state).toEqual({ status: "loading" });
  });
});
