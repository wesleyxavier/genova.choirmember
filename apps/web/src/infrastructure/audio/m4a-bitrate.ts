import { MAX_AUDIO_BYTES } from "@/domain/constants/choir.constants";

export const MAX_AAC_BITRATE_KBPS = 96;
export const MIN_AAC_BITRATE_KBPS = 32;
/** Keeps headroom for MP4/M4A container boxes and framing overhead. */
export const M4A_CONTAINER_MARGIN = 0.94;
export const BITRATE_STEP_KBPS = 8;

export type BitratePlanResult =
  | {
      ok: true;
      targetKbps: number;
      maxFitKbps: number;
      sourceKbps: number | null;
      estimatedBytes: number;
    }
  | {
      ok: false;
      reason: "too_long";
      maxDurationSec: number;
    };

/** Maximum duration (seconds) that fits in `maxBytes` at the 32 kbps floor. */
export function maxSupportedDurationSec(maxBytes: number = MAX_AUDIO_BYTES): number {
  return Math.floor((maxBytes * 8 * M4A_CONTAINER_MARGIN) / (MIN_AAC_BITRATE_KBPS * 1000));
}

/**
 * Computes target stereo AAC-LC bitrate:
 * `min(96 kbps, sourceKbps, (4.5 MiB * 8 * margin) / durationSec)`.
 * Never drops below 32 kbps; returns `{ ok: false, reason: "too_long" }` if even
 * 32 kbps would exceed 4.5 MiB.
 */
export function planAacBitrateKbps(
  fileSizeBytes: number,
  durationSec?: number,
  maxBytes: number = MAX_AUDIO_BYTES
): BitratePlanResult {
  const hasDuration =
    typeof durationSec === "number" && Number.isFinite(durationSec) && durationSec > 0;
  const hasSize = Number.isFinite(fileSizeBytes) && fileSizeBytes > 0;
  const sourceKbps =
    hasDuration && hasSize ? Math.round((fileSizeBytes * 8) / (durationSec * 1000)) : null;

  if (!hasDuration) {
    const targetKbps =
      sourceKbps !== null
        ? Math.max(MIN_AAC_BITRATE_KBPS, Math.min(MAX_AAC_BITRATE_KBPS, sourceKbps))
        : MAX_AAC_BITRATE_KBPS;
    return {
      ok: true,
      targetKbps,
      maxFitKbps: MAX_AAC_BITRATE_KBPS,
      sourceKbps,
      estimatedBytes: maxBytes,
    };
  }

  const maxFitKbps = Math.floor((maxBytes * 8 * M4A_CONTAINER_MARGIN) / (durationSec * 1000));
  if (maxFitKbps < MIN_AAC_BITRATE_KBPS) {
    return {
      ok: false,
      reason: "too_long",
      maxDurationSec: maxSupportedDurationSec(maxBytes),
    };
  }

  const desiredKbps =
    sourceKbps !== null && sourceKbps < MAX_AAC_BITRATE_KBPS
      ? Math.max(MIN_AAC_BITRATE_KBPS, sourceKbps)
      : MAX_AAC_BITRATE_KBPS;
  const targetKbps = Math.min(desiredKbps, maxFitKbps);
  const estimatedBytes = Math.ceil((targetKbps * 1000 * durationSec) / (8 * M4A_CONTAINER_MARGIN));

  return {
    ok: true,
    targetKbps,
    maxFitKbps,
    sourceKbps,
    estimatedBytes,
  };
}

/** Steps down bitrate by one increment while keeping the 32 kbps floor. */
export function stepDownBitrateKbps(currentKbps: number): number | null {
  if (currentKbps <= MIN_AAC_BITRATE_KBPS) return null;
  return Math.max(MIN_AAC_BITRATE_KBPS, currentKbps - BITRATE_STEP_KBPS);
}
