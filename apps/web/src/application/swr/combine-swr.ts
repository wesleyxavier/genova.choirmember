import type { SwrResult, SwrStream } from "@/domain/entities/swr-result";

type Streams = Record<string, SwrStream<unknown>>;

export type CombinedData<S extends Streams> = {
  [K in keyof S]: S[K] extends SwrStream<infer T> ? T : never;
};

type Event =
  | { key: string; kind: "result"; result: SwrResult<unknown> }
  | { key: string; kind: "failed"; error: unknown }
  | { key: string; kind: "done" };

/**
 * Runs several SWR streams at the same time and yields the combined value each time one of them
 * emits, once every stream has emitted at least once.
 *
 * - `source` is `"cache"` while any stream still shows the cache, `"network"` when all are fresh.
 * - `changed` is `true` only when the stream that just emitted is a network answer that changed.
 * - A stream that fails (no cache and no network) fails the whole combination.
 * - `return()` on the combined stream stops every source stream.
 */
export async function* combineSwr<S extends Streams>(streams: S): SwrStream<CombinedData<S>> {
  const keys = Object.keys(streams);
  if (keys.length === 0) return;

  const latest = new Map<string, SwrResult<unknown>>();
  const queue: Event[] = [];
  let wake: (() => void) | null = null;
  const push = (event: Event) => {
    queue.push(event);
    wake?.();
    wake = null;
  };

  for (const key of keys) {
    void (async () => {
      try {
        for await (const result of streams[key]) push({ key, kind: "result", result });
      } catch (error) {
        push({ key, kind: "failed", error });
      } finally {
        push({ key, kind: "done" });
      }
    })();
  }

  let running = keys.length;
  try {
    while (running > 0 || queue.length > 0) {
      const event = queue.shift();
      if (!event) {
        await new Promise<void>((resolve) => {
          wake = resolve;
        });
        continue;
      }
      if (event.kind === "done") {
        running -= 1;
        continue;
      }
      if (event.kind === "failed") throw event.error;

      latest.set(event.key, event.result);
      if (latest.size < keys.length) continue;

      const data: Record<string, unknown> = {};
      let allNetwork = true;
      for (const key of keys) {
        const value = latest.get(key) as SwrResult<unknown>;
        data[key] = value.data;
        if (value.source === "cache") allNetwork = false;
      }
      yield {
        data: data as CombinedData<S>,
        source: allNetwork ? "network" : "cache",
        changed: event.result.source === "network" && event.result.changed,
      };
    }
  } finally {
    for (const key of keys) void streams[key].return(undefined);
  }
}

/** Keeps the screen working when an optional stream fails: it then yields `fallback`. */
export async function* withFallback<T>(stream: SwrStream<T>, fallback: T): SwrStream<T> {
  let emitted = false;
  try {
    for await (const result of stream) {
      emitted = true;
      yield result;
    }
  } catch (error) {
    if (emitted) throw error;
    yield { data: fallback, source: "network", changed: false };
  }
}

/** Waits for the last answer of a stream (the network one when there is one). */
export async function readLatest<T>(stream: SwrStream<T>): Promise<T> {
  let last: SwrResult<T> | undefined;
  for await (const result of stream) last = result;
  if (!last) throw new Error("The stream ended without a value");
  return last.data;
}

/**
 * Maps the data of every result. When the input is the same reference as the last one
 * (the network answer equals the cache), the output is the same reference too.
 */
export async function* mapSwr<T, U>(stream: SwrStream<T>, map: (data: T) => U): SwrStream<U> {
  let lastInput: T | undefined;
  let lastOutput: U | undefined;
  let hasLast = false;
  for await (const result of stream) {
    if (!hasLast || result.data !== lastInput) {
      lastInput = result.data;
      lastOutput = map(result.data);
      hasLast = true;
    }
    yield { data: lastOutput as U, source: result.source, changed: result.changed };
  }
}
