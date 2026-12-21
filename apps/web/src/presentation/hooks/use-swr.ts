import { useCallback, useEffect, useRef, useState } from "react";
import type { SwrSource, SwrStream } from "@/domain/entities/swr-result";

export type SwrState<T> =
  | { status: "loading" }
  | { status: "error"; error: unknown }
  | { status: "ready"; data: T; source: SwrSource };

interface Stored<T> {
  key: string;
  state: SwrState<T>;
}

/**
 * Reads a stream of cache-then-network results into React state.
 *
 * - `loading` shows only until the first value arrives (the skeleton is for the first access).
 * - A new value replaces the old one in place. A network answer never goes back to `loading`.
 * - `reload` opens the stream again. It keeps the data on screen while the new read runs.
 * - `mutate` shows a confirmed local write at once (Q20), with no request.
 * - A new `key` (another query or another view) starts from `loading`.
 * - When `enabled` is false, nothing is read.
 */
export function useSwr<T>(open: () => SwrStream<T>, key: string, enabled = true) {
  const [stored, setStored] = useState<Stored<T>>({ key, state: { status: "loading" } });
  const [version, setVersion] = useState(0);
  const openRef = useRef(open);
  openRef.current = open;

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const stream = openRef.current();

    void (async () => {
      try {
        for await (const result of stream) {
          if (!active) return;
          setStored({ key, state: { status: "ready", data: result.data, source: result.source } });
        }
      } catch (error) {
        if (active) setStored({ key, state: { status: "error", error } });
      }
    })();

    return () => {
      active = false;
      void stream.return(undefined);
    };
  }, [key, enabled, version]);

  const reload = useCallback(() => {
    setStored((current) =>
      current.state.status === "error" ? { key: current.key, state: { status: "loading" } } : current
    );
    setVersion((v) => v + 1);
  }, []);

  /** Applies a confirmed local write to the data on screen. It does not touch the network or the snapshot. */
  const mutate = useCallback((update: (data: T) => T) => {
    setStored((current) => {
      if (current.state.status !== "ready") return current;
      const data = update(current.state.data);
      if (data === current.state.data) return current;
      return { key: current.key, state: { ...current.state, data } };
    });
  }, []);

  const state: SwrState<T> = stored.key === key ? stored.state : { status: "loading" };
  return { state, reload, mutate };
}
