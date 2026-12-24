import { describe, expect, it } from "vitest";
import { SNAPSHOT_TTL_MS, isSnapshotStale } from "./cache.constants";

describe("isSnapshotStale", () => {
  const now = 1_000_000;

  it("uses a 30 s TTL", () => {
    expect(SNAPSHOT_TTL_MS).toBe(30_000);
  });

  it("is fresh at 10 s", () => {
    expect(isSnapshotStale(now - 10_000, now)).toBe(false);
  });

  it("is fresh at exactly 30 s", () => {
    expect(isSnapshotStale(now - 30_000, now)).toBe(false);
  });

  it("is stale at 30.001 s", () => {
    expect(isSnapshotStale(now - 30_001, now)).toBe(true);
  });

  it("is stale when the timestamp was invalidated (0)", () => {
    expect(isSnapshotStale(0, now)).toBe(true);
  });
});
