import { describe, expect, it } from "vitest";
import { MAX_AUDIO_BYTES } from "@/domain/constants/choir.constants";
import {
  MAX_AAC_BITRATE_KBPS,
  MIN_AAC_BITRATE_KBPS,
  maxSupportedDurationSec,
  planAacBitrateKbps,
  stepDownBitrateKbps,
} from "./m4a-bitrate";

describe("planAacBitrateKbps (UC-03)", () => {
  it("caps 128 kbps 3-minute audio at 96 kbps", () => {
    const duration = 180;
    const size = Math.round((128_000 * duration) / 8);
    const plan = planAacBitrateKbps(size, duration);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.targetKbps).toBe(MAX_AAC_BITRATE_KBPS);
    expect(plan.estimatedBytes).toBeLessThanOrEqual(MAX_AUDIO_BYTES);
  });

  it("preserves lower source bitrate (64 kbps) without upsampling", () => {
    const duration = 180;
    const size = Math.round((64_000 * duration) / 8);
    const plan = planAacBitrateKbps(size, duration);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.targetKbps).toBe(64);
  });

  it("reduces bitrate below 96 kbps for a 10-minute song to stay within 4.5 MiB", () => {
    const duration = 600;
    const size = 12_000_000;
    const plan = planAacBitrateKbps(size, duration);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.targetKbps).toBeLessThan(96);
    expect(plan.targetKbps).toBeGreaterThanOrEqual(MIN_AAC_BITRATE_KBPS);
    expect(plan.estimatedBytes).toBeLessThanOrEqual(MAX_AUDIO_BYTES);
  });

  it("rejects audio too long to fit at the 32 kbps floor with maxDurationSec", () => {
    const tooLong = maxSupportedDurationSec() + 60;
    const plan = planAacBitrateKbps(20_000_000, tooLong);
    expect(plan.ok).toBe(false);
    if (plan.ok) return;
    expect(plan.reason).toBe("too_long");
    expect(plan.maxDurationSec).toBe(maxSupportedDurationSec());
  });

  it("steps down bitrate until hitting the 32 kbps floor", () => {
    expect(stepDownBitrateKbps(96)).toBe(88);
    expect(stepDownBitrateKbps(36)).toBe(32);
    expect(stepDownBitrateKbps(32)).toBeNull();
  });
});
