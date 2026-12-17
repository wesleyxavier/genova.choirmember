"use client";

import type {
  OpusWorkerRequest,
  OpusWorkerResponse,
} from "@/infrastructure/audio/opus-encoder.worker";

export interface OpusConversionResult {
  blob: Blob;
  fileName: string;
  mimeType: string;
  converted: boolean;
}

export function isFullOrPlaybackLabel(label: string): boolean {
  const norm = label.trim().toLowerCase();
  return (
    norm === "full" ||
    norm === "todos" ||
    norm === "instrumental" ||
    norm === "playback"
  );
}

export async function convertAudioToOpusInBrowser(
  file: File,
  label: string,
  onProgress?: (pct: number) => void
): Promise<OpusConversionResult> {
  const stereo = isFullOrPlaybackLabel(label);
  const bitrateKbps: 64 | 96 = stereo ? 96 : 64;
  const channels: 1 | 2 = stereo ? 2 : 1;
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

  try {
    const arrayBuffer = await file.arrayBuffer();
    const audioCtx = new AudioContext();
    let decoded: AudioBuffer;
    try {
      decoded = await audioCtx.decodeAudioData(arrayBuffer);
    } finally {
      await audioCtx.close().catch(() => undefined);
    }

    const pcmChannels: Float32Array[] = [];
    for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
      pcmChannels.push(new Float32Array(decoded.getChannelData(ch)));
    }

    const worker = new Worker(
      new URL("@/infrastructure/audio/opus-encoder.worker.ts", import.meta.url),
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
    };
  } catch {
    return {
      blob: file,
      fileName: file.name,
      mimeType: file.type || "audio/mpeg",
      converted: false,
    };
  }
}
