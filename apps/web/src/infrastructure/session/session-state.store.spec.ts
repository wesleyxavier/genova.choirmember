import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { IndexedDbSessionStateStore } from "./session-state.store";

describe("IndexedDbSessionStateStore", () => {
  it("starts empty", async () => {
    const store = new IndexedDbSessionStateStore();
    expect(await store.getLastSuccessfulValidationAt()).toBeNull();
    expect(await store.isPendingLogout()).toBe(false);
  });

  it("keeps the last validation and the pendingLogout flag", async () => {
    const store = new IndexedDbSessionStateStore();
    await store.setLastSuccessfulValidationAt(123);
    await store.setPendingLogout(true);

    const other = new IndexedDbSessionStateStore();
    expect(await other.getLastSuccessfulValidationAt()).toBe(123);
    expect(await other.isPendingLogout()).toBe(true);

    await other.setPendingLogout(false);
    expect(await store.isPendingLogout()).toBe(false);
  });
});
