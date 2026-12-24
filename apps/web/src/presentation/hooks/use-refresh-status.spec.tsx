import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { refreshStatusStore } from "@/infrastructure/cache/refresh-status.store";
import { useRefreshStatus } from "./use-refresh-status";

beforeEach(() => refreshStatusStore.reset());
afterEach(() => cleanup());

describe("useRefreshStatus", () => {
  it("follows the counter of revalidations in flight", () => {
    const { result } = renderHook(() => useRefreshStatus());
    expect(result.current).toBe(0);

    act(() => refreshStatusStore.begin());
    act(() => refreshStatusStore.begin());
    expect(result.current).toBe(2);

    act(() => refreshStatusStore.end());
    expect(result.current).toBe(1);
    act(() => refreshStatusStore.end());
    expect(result.current).toBe(0);
  });
});
