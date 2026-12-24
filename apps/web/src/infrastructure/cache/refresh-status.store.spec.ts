import { beforeEach, describe, expect, it, vi } from "vitest";
import { refreshStatusStore } from "./refresh-status.store";

describe("refreshStatusStore", () => {
  beforeEach(() => {
    refreshStatusStore.reset();
  });

  it("counts paired begin and end calls", () => {
    refreshStatusStore.begin();
    refreshStatusStore.begin();
    expect(refreshStatusStore.getSnapshot()).toBe(2);
    refreshStatusStore.end();
    expect(refreshStatusStore.getSnapshot()).toBe(1);
    refreshStatusStore.end();
    expect(refreshStatusStore.getSnapshot()).toBe(0);
  });

  it("never goes below zero on an extra end", () => {
    refreshStatusStore.end();
    refreshStatusStore.end();
    expect(refreshStatusStore.getSnapshot()).toBe(0);
    refreshStatusStore.begin();
    expect(refreshStatusStore.getSnapshot()).toBe(1);
  });

  it("notifies subscribers and stops after unsubscribe", () => {
    const listener = vi.fn();
    const unsubscribe = refreshStatusStore.subscribe(listener);
    refreshStatusStore.begin();
    refreshStatusStore.end();
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
    refreshStatusStore.begin();
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
