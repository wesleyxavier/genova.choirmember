import { describe, expect, it } from "vitest";
import { MAX_OPUS_BITRATE_KBPS, resolveTargetBitrateKbps } from "./audio-opus.client";

describe("audio-opus.client (UC-09)", () => {
  it("never targets more than 96 kbps", () => {
    expect(MAX_OPUS_BITRATE_KBPS).toBe(96);
    expect(resolveTargetBitrateKbps(1_440_000 * 2, 60)).toBe(96);
  });

  it("caps bitrate at 96 kbps max and preserves lower source bitrates", () => {
    expect(resolveTargetBitrateKbps(0, 120)).toBe(96);
    expect(resolveTargetBitrateKbps(1000)).toBe(96);
    // 192 kbps * 60s -> capped at 96 kbps max
    expect(resolveTargetBitrateKbps(1_440_000, 60)).toBe(96);
    // 64 kbps * 60s = 480_000 bytes -> preserves 64 kbps
    expect(resolveTargetBitrateKbps(480_000, 60)).toBe(64);
    // 48 kbps * 60s = 360_000 bytes -> preserves 48 kbps
    expect(resolveTargetBitrateKbps(360_000, 60)).toBe(48);
  });
});
