import { beforeEach, describe, expect, it, vi } from "vitest";
import { screenUpdatedStore } from "./screen-updated.store";

beforeEach(() => screenUpdatedStore.reset());

describe("screenUpdatedStore", () => {
  it("counts notifications and calls the listeners", () => {
    const listener = vi.fn();
    const unsubscribe = screenUpdatedStore.subscribe(listener);
    screenUpdatedStore.notify();
    screenUpdatedStore.notify();
    expect(screenUpdatedStore.getSnapshot()).toBe(2);
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    screenUpdatedStore.notify();
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
