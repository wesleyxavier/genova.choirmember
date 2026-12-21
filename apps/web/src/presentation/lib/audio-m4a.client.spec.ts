import { describe, expect, it, vi } from "vitest";
import { MAX_AUDIO_BYTES } from "@/domain/constants/choir.constants";
import {
  AudioEncodingError,
  encodeStereoM4aWithBudget,
  ensureStereoChannels,
} from "./audio-m4a.client";

describe("audio-m4a client (UC-03)", () => {
  it("duplicates mono input into stereo (never mono)", () => {
    const mono = new Float32Array([0.1, 0.2, -0.3]);
    const [left, right] = ensureStereoChannels([mono]);
    expect(left).toHaveLength(3);
    expect(right).toHaveLength(3);
    expect(Array.from(right)).toEqual(Array.from(left));
  });

  it("steps bitrate down when encoded bytes exceed 4.5 MiB", async () => {
    const attempts: number[] = [];
    const backend = {
      encode: vi.fn(async (_pcm: [Float32Array, Float32Array], _rate: number, kbps: number) => {
        attempts.push(kbps);
        // Oversized on the first attempt, fits on the second.
        if (attempts.length === 1) return new Uint8Array(MAX_AUDIO_BYTES + 100);
        return new Uint8Array(MAX_AUDIO_BYTES - 100);
      }),
    };

    const result = await encodeStereoM4aWithBudget(
      [new Float32Array(100), new Float32Array(100)],
      48_000,
      3_000_000,
      180,
      backend
    );

    expect(attempts.length).toBe(2);
    expect(attempts[1]).toBeLessThan(attempts[0]);
    expect(result.bytes.byteLength).toBeLessThanOrEqual(MAX_AUDIO_BYTES);
  });

  it("rejects with too_long when output stays over 4.5 MiB at the 32 kbps floor", async () => {
    const backend = {
      encode: vi.fn(async () => new Uint8Array(MAX_AUDIO_BYTES + 10)),
    };
    await expect(
      encodeStereoM4aWithBudget(
        [new Float32Array(10), new Float32Array(10)],
        48_000,
        1_000_000,
        120,
        backend
      )
    ).rejects.toMatchObject({ code: "too_long" } satisfies Partial<AudioEncodingError>);
  });
});
