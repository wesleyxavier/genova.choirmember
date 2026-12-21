import { describe, expect, it, vi } from "vitest";
import type { SwrResult, SwrStream } from "@/domain/entities/swr-result";
import { cached, collect, fresh, streamOf } from "@/test-support/swr-fixtures";
import { combineSwr, mapSwr, readLatest, withFallback } from "./combine-swr";

/** A stream the test drives by hand. */
function controlled<T>() {
  const queue: Array<SwrResult<T> | { error: unknown }> = [];
  let wake: (() => void) | null = null;
  let closed = false;
  const returned = vi.fn();
  async function* gen(): SwrStream<T> {
    try {
      for (;;) {
        const next = queue.shift();
        if (next) {
          if ("error" in next) throw next.error;
          yield next;
          continue;
        }
        if (closed) return;
        await new Promise<void>((resolve) => (wake = resolve));
      }
    } finally {
      returned();
    }
  }
  const poke = () => {
    wake?.();
    wake = null;
  };
  return {
    stream: gen(),
    returned,
    emit(result: SwrResult<T>) {
      queue.push(result);
      poke();
    },
    fail(error: unknown) {
      queue.push({ error });
      poke();
    },
    close() {
      closed = true;
      poke();
    },
  };
}

describe("combineSwr", () => {
  it("waits for every stream before yielding", async () => {
    const a = controlled<number>();
    const b = controlled<string>();
    const out = combineSwr({ a: a.stream, b: b.stream });
    const first = out.next();

    a.emit(cached(1));
    await Promise.resolve();
    b.emit(cached("x"));

    expect((await first).value).toEqual({ data: { a: 1, b: "x" }, source: "cache", changed: false });
    a.close();
    b.close();
  });

  it("is a network result only when every stream is fresh, and reports changed from the last emitter", async () => {
    const results = await collect(
      combineSwr({
        a: streamOf(cached(1), fresh(2)),
        b: streamOf(cached("x"), fresh("y", false)),
      })
    );
    expect(results.at(-1)).toMatchObject({ source: "network", data: { a: 2, b: "y" } });
    expect(results.some((r) => r.source === "cache")).toBe(true);
    // `changed` belongs to the stream that just emitted: the changed one (a) shows up once.
    expect(results.filter((r) => r.changed)).toHaveLength(1);
  });

  it("fails when one stream fails", async () => {
    const a = controlled<number>();
    const b = controlled<number>();
    const out = combineSwr({ a: a.stream, b: b.stream });
    const pending = out.next();
    b.fail(new Error("down"));
    await expect(pending).rejects.toThrow("down");
    a.close();
  });

  it("stops every source stream on return()", async () => {
    const a = controlled<number>();
    const b = controlled<number>();
    const out = combineSwr({ a: a.stream, b: b.stream });
    const first = out.next();
    a.emit(cached(1));
    b.emit(cached(2));
    await first;
    await out.return(undefined);
    a.close();
    b.close();
    await vi.waitFor(() => {
      expect(a.returned).toHaveBeenCalled();
      expect(b.returned).toHaveBeenCalled();
    });
  });

  it("ends with no streams", async () => {
    expect(await collect(combineSwr({}))).toEqual([]);
  });
});

describe("withFallback", () => {
  it("passes the results through", async () => {
    const out = await collect(withFallback(streamOf(cached([1])), []));
    expect(out).toEqual([cached([1])]);
  });

  it("yields the fallback when the stream fails before any value", async () => {
    const failing = (async function* (): SwrStream<number[]> {
      throw new Error("down");
    })();
    const out = await collect(withFallback(failing, []));
    expect(out).toEqual([{ data: [], source: "network", changed: false }]);
  });

  it("rethrows a failure after a value", async () => {
    const failing = (async function* (): SwrStream<number[]> {
      yield cached([1]);
      throw new Error("late");
    })();
    await expect(collect(withFallback(failing, []))).rejects.toThrow("late");
  });
});

describe("mapSwr", () => {
  it("keeps the same output reference when the input reference is the same", async () => {
    const data = [1, 2];
    const map = vi.fn((list: number[]) => ({ total: list.length }));
    const out = await collect(mapSwr(streamOf(cached(data), fresh(data, false)), map));
    expect(out[0].data).toBe(out[1].data);
    expect(map).toHaveBeenCalledTimes(1);
  });

  it("maps again when the data changed", async () => {
    const out = await collect(mapSwr(streamOf(cached([1]), fresh([1, 2])), (l) => l.length));
    expect(out.map((r) => r.data)).toEqual([1, 2]);
  });
});

describe("readLatest", () => {
  it("returns the last answer", async () => {
    expect(await readLatest(streamOf(cached(1), fresh(2)))).toBe(2);
  });

  it("throws when the stream is empty", async () => {
    await expect(readLatest(streamOf<number>())).rejects.toThrow("without a value");
  });
});
