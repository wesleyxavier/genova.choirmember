"use client";

import type {
  OpusWorkerRequest,
  OpusWorkerResponse,
} from "@/client/infrastructure/audio/opus-encoder.worker";

export interface OpusConversionResult {
  blob: Blob;
  fileName: string;
  mimeType: string;
  converted: boolean;
  /** Length of the source audio in seconds; absent when the browser cannot read it. */
  durationSec?: number;
}

const DURATION_TIMEOUT_MS = 5_000;
export const MAX_OPUS_BITRATE_KBPS = 96;
const MIN_OPUS_BITRATE_KBPS = 16;

/** Caps encoding at 96 kbps max while preserving lower source bitrates (< 96 kbps). */
export function resolveTargetBitrateKbps(
  fileSizeBytes: number,
  durationSec?: number
): number {
  if (
    !durationSec ||
    !Number.isFinite(durationSec) ||
    durationSec <= 0 ||
    !Number.isFinite(fileSizeBytes) ||
    fileSizeBytes <= 0
  ) {
    return MAX_OPUS_BITRATE_KBPS;
  }
  const sourceKbps = Math.round((fileSizeBytes * 8) / (durationSec * 1000));
  if (sourceKbps >= MAX_OPUS_BITRATE_KBPS) {
    return MAX_OPUS_BITRATE_KBPS;
  }
  return Math.max(MIN_OPUS_BITRATE_KBPS, sourceKbps);
}

/** Reads the length of an audio file from its metadata. Resolves undefined when unknown. */
function readAudioDuration(file: Blob): Promise<number | undefined> {
  if (typeof document === "undefined" || typeof URL.createObjectURL !== "function") {
    return Promise.resolve(undefined);
  }
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = document.createElement("audio");
    const finish = (value: number | undefined) => {
      window.clearTimeout(timer);
      URL.revokeObjectURL(url);
      resolve(value);
    };
    const timer = window.setTimeout(() => finish(undefined), DURATION_TIMEOUT_MS);
    audio.preload = "metadata";
    audio.onloadedmetadata = () =>
      finish(Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : undefined);
    audio.onerror = () => finish(undefined);
    audio.src = url;
  });
}

export async function convertAudioToOpusInBrowser(
  file: File,
  _label: string,
  onProgress?: (pct: number) => void
): Promise<OpusConversionResult> {
  // Always encode stereo (never mono), capping bitrate at 96 kbps max.
  const channels = 2 as const;
  const baseName = file.name.replace(/\.[^.]+$/, "");

  if (
    typeof window === "undefined" ||
    typeof Worker === "undefined" ||
    typeof AudioContext === "undefined"
  ) {
    return {
      blob: file,
      fileName: file.name,
      mimeType: file.type || "audio/mpeg",
      converted: false,
    };
  }

  let durationSec: number | undefined;
  try {
    const arrayBuffer = await file.arrayBuffer();
    const audioCtx = new AudioContext();
    let decoded: AudioBuffer;
    try {
      decoded = await audioCtx.decodeAudioData(arrayBuffer);
    } finally {
      await audioCtx.close().catch(() => undefined);
    }
    durationSec = decoded.duration > 0 ? decoded.duration : undefined;
    const bitrateKbps = resolveTargetBitrateKbps(file.size, durationSec);

    const pcmChannels: Float32Array[] = [];
    for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
      pcmChannels.push(new Float32Array(decoded.getChannelData(ch)));
    }

    const worker = new Worker(
      new URL("@/client/infrastructure/audio/opus-encoder.worker.ts", import.meta.url),
      { type: "module" }
    );

    const encodedBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
      const id = `opus-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      worker.onmessage = (event: MessageEvent<OpusWorkerResponse>) => {
        const msg = event.data;
        if (msg.id !== id) return;
        if (msg.type === "progress") {
          onProgress?.(msg.progress);
        } else if (msg.type === "done") {
          worker.terminate();
          resolve(msg.buffer);
        } else if (msg.type === "error") {
          worker.terminate();
          reject(new Error(msg.error));
        }
      };

      worker.onerror = (err) => {
        worker.terminate();
        reject(new Error(err.message || "Opus worker error"));
      };

      const req: OpusWorkerRequest = {
        id,
        pcmChannels,
        sampleRate: decoded.sampleRate,
        bitrateKbps,
        channels,
      };
      worker.postMessage(req);
    });

    return {
      blob: new Blob([encodedBuffer], { type: "audio/ogg;codecs=opus" }),
      fileName: `${baseName}.opus`,
      mimeType: "audio/ogg;codecs=opus",
      converted: true,
      durationSec,
    };
  } catch {
    return {
      blob: file,
      fileName: file.name,
      mimeType: file.type || "audio/mpeg",
      converted: false,
      durationSec: durationSec ?? (await readAudioDuration(file)),
    };
  }
}
