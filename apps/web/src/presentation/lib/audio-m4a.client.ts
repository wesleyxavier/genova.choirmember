import { MAX_AUDIO_BYTES } from "@/domain/constants/choir.constants";
import {
  planAacBitrateKbps,
  stepDownBitrateKbps,
} from "@/infrastructure/audio/m4a-bitrate";

export type AudioEncodingErrorCode = "too_long" | "unsupported" | "corrupted";

export class AudioEncodingError extends Error {
  constructor(
    public readonly code: AudioEncodingErrorCode,
    message: string,
    public readonly maxDurationSec?: number
  ) {
    super(message);
    this.name = "AudioEncodingError";
  }
}

export interface M4aConversionResult {
  blob: Blob;
  fileName: string;
  mimeType: "audio/mp4";
  converted: boolean;
  bitrateKbps: number;
  channels: 2;
  durationSec?: number;
}

/** Ensures stereo output (duplicates mono channel; never returns mono). */
export function ensureStereoChannels(input: Float32Array[]): [Float32Array, Float32Array] {
  if (input.length === 0) {
    throw new AudioEncodingError("corrupted", "Audio contains no channels.");
  }
  if (input.length === 1) {
    return [input[0], new Float32Array(input[0])];
  }
  return [input[0], input[1]];
}

export interface AacEncoderBackend {
  encode(
    stereoPcm: [Float32Array, Float32Array],
    sampleRate: number,
    bitrateKbps: number
  ): Promise<Uint8Array>;
}

interface AacWasmExports {
  memory: WebAssembly.Memory;
  aac_wasm_alloc: (size: number) => number;
  aac_wasm_free: (ptr: number, cap: number) => void;
  aac_wasm_encode_m4a: (
    leftPtr: number,
    rightPtr: number,
    frames: number,
    sampleRate: number,
    bitrateBps: number,
    outLenPtr: number
  ) => number;
}

const AAC_WASM_URL = "/wasm/aac_encoder.wasm";
let wasmBackendPromise: Promise<AacEncoderBackend> | null = null;

/** Lazily loads `/wasm/aac_encoder.wasm` (pure-Rust `rusty_aac` + ISO-BMFF muxer). */
export function loadAacWasmBackend(wasmUrl: string = AAC_WASM_URL): Promise<AacEncoderBackend> {
  if (!wasmBackendPromise) {
    wasmBackendPromise = (async () => {
      const response = await fetch(wasmUrl);
      if (!response.ok) {
        throw new Error(`Failed to fetch AAC WASM (${response.status}): ${wasmUrl}`);
      }
      const bytes = await response.arrayBuffer();
      const { instance } = await WebAssembly.instantiate(bytes, {});
      const wasm = instance.exports as unknown as AacWasmExports;

      return {
        async encode(
          stereoPcm: [Float32Array, Float32Array],
          sampleRate: number,
          bitrateKbps: number
        ): Promise<Uint8Array> {
          const [left, right] = stereoPcm;
          const frames = Math.min(left.length, right.length);
          const floatBytes = frames * 4;
          const leftPtr = wasm.aac_wasm_alloc(floatBytes);
          const rightPtr = wasm.aac_wasm_alloc(floatBytes);
          const outLenPtr = wasm.aac_wasm_alloc(4);
          try {
            new Float32Array(wasm.memory.buffer, leftPtr, frames).set(left.subarray(0, frames));
            new Float32Array(wasm.memory.buffer, rightPtr, frames).set(right.subarray(0, frames));
            const outPtr = wasm.aac_wasm_encode_m4a(
              leftPtr,
              rightPtr,
              frames,
              sampleRate,
              Math.round(bitrateKbps * 1000),
              outLenPtr
            );
            if (!outPtr) {
              throw new AudioEncodingError("corrupted", "AAC WASM encoding failed.");
            }
            const outLen = new Uint32Array(wasm.memory.buffer, outLenPtr, 1)[0];
            try {
              return new Uint8Array(wasm.memory.buffer, outPtr, outLen).slice();
            } finally {
              wasm.aac_wasm_free(outPtr, outLen);
            }
          } finally {
            wasm.aac_wasm_free(leftPtr, floatBytes);
            wasm.aac_wasm_free(rightPtr, floatBytes);
            wasm.aac_wasm_free(outLenPtr, 4);
          }
        },
      };
    })().catch((err) => {
      wasmBackendPromise = null;
      throw err;
    });
  }
  return wasmBackendPromise;
}

/**
 * Checks whether the current browser exposes WebCodecs `AudioEncoder` with
 * AAC-LC (`mp4a.40.2`) stereo support.
 */
export async function isWebCodecsAacSupported(
  sampleRate = 48_000,
  bitrateKbps = 96
): Promise<boolean> {
  const ctor = (globalThis as { AudioEncoder?: { isConfigSupported?: (cfg: unknown) => Promise<{ supported?: boolean }> } }).AudioEncoder;
  if (!ctor || typeof ctor.isConfigSupported !== "function") return false;
  try {
    const res = await ctor.isConfigSupported({
      codec: "mp4a.40.2",
      sampleRate,
      numberOfChannels: 2,
      bitrate: bitrateKbps * 1000,
    });
    return res.supported === true;
  } catch {
    return false;
  }
}

/**
 * Converts decoded PCM using the provided AAC backend, stepping bitrate down
 * (towards the 32 kbps floor) whenever the encoded `.m4a` exceeds 4.5 MiB.
 */
export async function encodeStereoM4aWithBudget(
  stereoPcm: [Float32Array, Float32Array],
  sampleRate: number,
  sourceFileSizeBytes: number,
  durationSec: number,
  backend: AacEncoderBackend,
  maxBytes: number = MAX_AUDIO_BYTES
): Promise<{ bytes: Uint8Array; bitrateKbps: number }> {
  const plan = planAacBitrateKbps(sourceFileSizeBytes, durationSec, maxBytes);
  if (!plan.ok) {
    throw new AudioEncodingError(
      "too_long",
      `Audio exceeds maximum duration (${plan.maxDurationSec}s) for 4.5 MB.`,
      plan.maxDurationSec
    );
  }

  let currentKbps: number | null = plan.targetKbps;
  while (currentKbps !== null) {
    const bytes = await backend.encode(stereoPcm, sampleRate, currentKbps);
    if (bytes.byteLength <= maxBytes) {
      return { bytes, bitrateKbps: currentKbps };
    }
    currentKbps = stepDownBitrateKbps(currentKbps);
  }

  throw new AudioEncodingError(
    "too_long",
    "Encoded audio still exceeds 4.5 MB at the 32 kbps minimum bitrate."
  );
}

/**
 * Converts any browser-decodable audio file into stereo AAC-LC `.m4a` (`audio/mp4`)
 * capped at 96 kbps (32 kbps floor) and 4.5 MiB.
 * Never falls back silently to Opus or raw MP3 (the API enforces `audio/mp4`).
 */
export async function convertAudioToM4aInBrowser(
  file: File,
  _label: string,
  backend?: AacEncoderBackend
): Promise<M4aConversionResult> {
  const baseName = file.name.replace(/\.[^.]+$/, "");

  // Already a valid .m4a within budget: pass straight through.
  const isM4a =
    (file.type && file.type.split(";")[0].trim().toLowerCase() === "audio/mp4") ||
    /\.m4a$/i.test(file.name);
  if (!backend && isM4a && file.size <= MAX_AUDIO_BYTES) {
    return {
      blob: new Blob([file], { type: "audio/mp4" }),
      fileName: `${baseName}.m4a`,
      mimeType: "audio/mp4",
      converted: false,
      bitrateKbps: 96,
      channels: 2,
    };
  }

  if (typeof AudioContext === "undefined") {
    throw new AudioEncodingError("unsupported", "AudioContext is unavailable.");
  }

  const audioCtx = new AudioContext();
  let decoded: AudioBuffer;
  try {
    decoded = await audioCtx.decodeAudioData(await file.arrayBuffer());
  } catch {
    throw new AudioEncodingError("corrupted", "Could not decode audio file.");
  } finally {
    await audioCtx.close().catch(() => undefined);
  }

  const durationSec = decoded.duration;
  const plan = planAacBitrateKbps(file.size, durationSec);
  if (!plan.ok) {
    throw new AudioEncodingError(
      "too_long",
      `Audio exceeds maximum duration (${plan.maxDurationSec}s) for 4.5 MB.`,
      plan.maxDurationSec
    );
  }

  const rawChannels: Float32Array[] = [];
  for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
    rawChannels.push(new Float32Array(decoded.getChannelData(ch)));
  }
  const stereo = ensureStereoChannels(rawChannels);

  let activeBackend = backend;
  if (!activeBackend) {
    try {
      activeBackend = await loadAacWasmBackend();
    } catch {
      throw new AudioEncodingError(
        "unsupported",
        "AAC (.m4a) WebAssembly encoder could not be loaded."
      );
    }
  }

  const { bytes, bitrateKbps } = await encodeStereoM4aWithBudget(
    stereo,
    decoded.sampleRate,
    file.size,
    durationSec,
    activeBackend
  );
  return {
    blob: new Blob([new Uint8Array(bytes)], { type: "audio/mp4" }),
    fileName: `${baseName}.m4a`,
    mimeType: "audio/mp4",
    converted: true,
    bitrateKbps,
    channels: 2,
    durationSec,
  };
}
