export interface OpusWasmExports {
  memory: WebAssembly.Memory;
  opus_wasm_alloc: (size: number) => number;
  opus_wasm_free: (ptr: number, size: number) => void;
  opus_wasm_encoder_create: (
    sampleRate: number,
    channels: number,
    application: number
  ) => number;
  opus_wasm_set_bitrate?: (encoder: number, bitrateBps: number) => number;
  opus_wasm_encode: (
    encoder: number,
    pcmPtr: number,
    frameSize: number,
    outPtr: number,
    maxOutBytes: number
  ) => number;
  opus_wasm_encoder_destroy: (encoder: number) => void;
}

export const MAX_OPUS_BITRATE_KBPS = 96;

export interface OpusEncodeOptions {
  /** Target Opus bitrate in kbps (1..96; capped at 96 kbps max). */
  bitrateKbps: number;
  channels: 2;
  onProgress?: (pct: number) => void;
  signal?: AbortSignal;
}

const WASM_URL = "/wasm/opus_encoder.wasm";
const OPUS_APPLICATION_AUDIO = 2049;
const OPUS_SUPPORTED_RATES = new Set([8000, 12000, 16000, 24000, 48000]);
const DEFAULT_TARGET_RATE = 48000;
const FRAME_DURATION_MS = 20;
const MAX_PACKET_BYTES = 4000;
const MAX_PACKETS_PER_PAGE = 50;
const MAX_SEGMENTS_PER_PAGE = 255;
const OPUS_PRE_SKIP = 312;
const AUDIO_EXTENSIONS = /\.(mp3|wav|ogg|opus|m4a|aac|flac|webm)$/i;

let wasmExportsPromise: Promise<OpusWasmExports> | null = null;

/** Resets the cached WASM instance (intended for testing). */
export function resetOpusWasmCache(): void {
  wasmExportsPromise = null;
}

/** Overrides the cached WASM instance (intended for testing). */
export function setOpusWasmExportsForTest(exports: OpusWasmExports | null): void {
  wasmExportsPromise = exports ? Promise.resolve(exports) : null;
}

/** Lazily loads and instantiates `/wasm/opus_encoder.wasm`. */
export async function loadOpusWasm(wasmUrl: string = WASM_URL): Promise<OpusWasmExports> {
  if (wasmExportsPromise) {
    return wasmExportsPromise;
  }

  wasmExportsPromise = (async () => {
    const importObject: WebAssembly.Imports = {};
    let response: Response;
    try {
      response = await fetch(wasmUrl);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to fetch Opus WASM: ${wasmUrl} (${reason})`);
    }
    if (!response.ok) {
      throw new Error(`Failed to fetch Opus WASM (${response.status}): ${wasmUrl}`);
    }

    let result: WebAssembly.WebAssemblyInstantiatedSource;
    if (typeof WebAssembly.instantiateStreaming === "function") {
      try {
        result = await WebAssembly.instantiateStreaming(response.clone(), importObject);
      } catch {
        const buffer = await response.arrayBuffer();
        result = await WebAssembly.instantiate(buffer, importObject);
      }
    } else {
      const buffer = await response.arrayBuffer();
      result = await WebAssembly.instantiate(buffer, importObject);
    }

    return result.instance.exports as unknown as OpusWasmExports;
  })().catch((err) => {
    wasmExportsPromise = null;
    throw err;
  });

  return wasmExportsPromise;
}

function createAbortError(): Error {
  if (typeof DOMException !== "undefined") {
    return new DOMException("Opus encoding aborted", "AbortError");
  }
  const err = new Error("Opus encoding aborted");
  err.name = "AbortError";
  return err;
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw createAbortError();
  }
}

function normalizeChannels(
  channelsData: Float32Array[],
  _targetChannels: 2
): Float32Array[] {
  if (channelsData.length === 0) {
    throw new Error("At least one PCM channel is required");
  }

  if (channelsData.length === 1) {
    return [channelsData[0], channelsData[0]];
  }
  return [channelsData[0], channelsData[1]];
}

function resampleChannelLinear(
  input: Float32Array,
  fromRate: number,
  toRate: number
): Float32Array {
  if (fromRate === toRate || input.length === 0) {
    return input;
  }
  const ratio = fromRate / toRate;
  const outLength = Math.max(1, Math.round(input.length / ratio));
  const output = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const srcPos = i * ratio;
    const idx = Math.floor(srcPos);
    const frac = srcPos - idx;
    const s0 = input[idx] ?? 0;
    const s1 = input[Math.min(idx + 1, input.length - 1)] ?? s0;
    output[i] = s0 + (s1 - s0) * frac;
  }
  return output;
}

const OGG_CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let r = i << 24;
    for (let j = 0; j < 8; j++) {
      r = (r & 0x80000000) !== 0 ? ((r << 1) ^ 0x04c11db7) >>> 0 : (r << 1) >>> 0;
    }
    table[i] = r >>> 0;
  }
  return table;
})();

/** Computes standard Ogg CRC32 (MSB-first, polynomial 0x04C11DB7). */
export function computeOggCrc32(data: Uint8Array): number {
  let crc = 0;
  for (let i = 0; i < data.length; i++) {
    const lookup = ((crc >>> 24) ^ data[i]) & 0xff;
    crc = ((crc << 8) ^ OGG_CRC_TABLE[lookup]) >>> 0;
  }
  return crc >>> 0;
}

function buildOpusHead(channels: number, inputSampleRate: number): Uint8Array {
  const head = new Uint8Array(19);
  const view = new DataView(head.buffer);
  head.set([0x4f, 0x70, 0x75, 0x73, 0x48, 0x65, 0x61, 0x64], 0); // "OpusHead"
  view.setUint8(8, 1); // Version
  view.setUint8(9, channels);
  view.setUint16(10, OPUS_PRE_SKIP, true);
  view.setUint32(12, inputSampleRate >>> 0, true);
  view.setInt16(16, 0, true); // Output gain
  view.setUint8(18, 0); // Channel mapping family 0
  return head;
}

function buildOpusTags(vendor = "choirmember-opus-wasm"): Uint8Array {
  const vendorBytes = new TextEncoder().encode(vendor);
  const tags = new Uint8Array(16 + vendorBytes.length);
  const view = new DataView(tags.buffer);
  tags.set([0x4f, 0x70, 0x75, 0x73, 0x54, 0x61, 0x67, 0x73], 0); // "OpusTags"
  view.setUint32(8, vendorBytes.length, true);
  tags.set(vendorBytes, 12);
  view.setUint32(12 + vendorBytes.length, 0, true); // User comment list length
  return tags;
}

function buildOggPage(params: {
  headerType: number;
  granulePosition: bigint;
  serialNumber: number;
  pageSequence: number;
  packets: Uint8Array[];
}): Uint8Array {
  const segments: number[] = [];
  let payloadBytes = 0;

  for (const packet of params.packets) {
    payloadBytes += packet.length;
    let remaining = packet.length;
    while (remaining >= 255) {
      segments.push(255);
      remaining -= 255;
    }
    segments.push(remaining);
  }

  const headerSize = 27 + segments.length;
  const page = new Uint8Array(headerSize + payloadBytes);
  const view = new DataView(page.buffer);

  page.set([0x4f, 0x67, 0x67, 0x53], 0); // "OggS"
  view.setUint8(4, 0); // Stream structure version
  view.setUint8(5, params.headerType);
  view.setBigUint64(6, params.granulePosition, true);
  view.setUint32(14, params.serialNumber >>> 0, true);
  view.setUint32(18, params.pageSequence >>> 0, true);
  view.setUint32(22, 0, true); // CRC placeholder
  view.setUint8(26, segments.length);

  for (let i = 0; i < segments.length; i++) {
    page[27 + i] = segments[i];
  }

  let offset = headerSize;
  for (const packet of params.packets) {
    page.set(packet, offset);
    offset += packet.length;
  }

  const crc = computeOggCrc32(page);
  view.setUint32(22, crc, true);
  return page;
}

function concatUint8Arrays(chunks: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const chunk of chunks) {
    total += chunk.length;
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

/**
 * Encodes Float32 PCM channels into a valid Ogg/Opus byte stream (`Uint8Array`).
 */
export async function encodePcmToOggOpus(
  pcmFloat32Channels: Float32Array[],
  sampleRate: number,
  options: OpusEncodeOptions
): Promise<Uint8Array> {
  throwIfAborted(options.signal);

  const channels = 2 as const;
  if ((options.channels as number) !== 2) {
    throw new Error("Mono Opus encoding is disabled; stereo (2 channels) is required");
  }
  if (
    !Number.isFinite(options.bitrateKbps) ||
    options.bitrateKbps <= 0 ||
    options.bitrateKbps > MAX_OPUS_BITRATE_KBPS
  ) {
    throw new Error(
      `Invalid Opus bitrateKbps (${options.bitrateKbps}); max allowed is ${MAX_OPUS_BITRATE_KBPS} kbps`
    );
  }
  const targetBitrateBps = Math.max(16, Math.round(options.bitrateKbps)) * 1000;
  const targetRate = OPUS_SUPPORTED_RATES.has(sampleRate) ? sampleRate : DEFAULT_TARGET_RATE;
  const normalized = normalizeChannels(pcmFloat32Channels, channels).map((ch) =>
    resampleChannelLinear(ch, sampleRate, targetRate)
  );

  const totalSamples = normalized[0].length;
  const frameSize = Math.round((targetRate * FRAME_DURATION_MS) / 1000);
  const totalFrames = Math.max(1, Math.ceil(totalSamples / frameSize));
  const granulePerFrame = BigInt(Math.round((frameSize * 48000) / targetRate));

  const wasm = await loadOpusWasm();
  throwIfAborted(options.signal);

  const encoder = wasm.opus_wasm_encoder_create(targetRate, channels, OPUS_APPLICATION_AUDIO);
  if (encoder === 0) {
    throw new Error(`Failed to create Opus encoder (rate=${targetRate}, ch=${channels})`);
  }
  if (wasm.opus_wasm_set_bitrate) {
    const ctlStatus = wasm.opus_wasm_set_bitrate(encoder, targetBitrateBps);
    if (ctlStatus < 0) {
      wasm.opus_wasm_encoder_destroy(encoder);
      throw new Error(`Failed to set Opus bitrate (${targetBitrateBps} bps): ${ctlStatus}`);
    }
  }

  const pcmByteLen = frameSize * channels * 2;
  const pcmPtr = wasm.opus_wasm_alloc(pcmByteLen);
  const outPtr = wasm.opus_wasm_alloc(MAX_PACKET_BYTES);

  if (pcmPtr === 0 || outPtr === 0) {
    if (pcmPtr !== 0) wasm.opus_wasm_free(pcmPtr, pcmByteLen);
    if (outPtr !== 0) wasm.opus_wasm_free(outPtr, MAX_PACKET_BYTES);
    wasm.opus_wasm_encoder_destroy(encoder);
    throw new Error("Failed to allocate WASM buffers for Opus encoding");
  }

  const serialNumber = 0x4f707573; // "Opus"
  const pages: Uint8Array[] = [];
  let pageSequence = 0;

  pages.push(
    buildOggPage({
      headerType: 0x02, // BOS
      granulePosition: 0n,
      serialNumber,
      pageSequence: pageSequence++,
      packets: [buildOpusHead(channels, sampleRate)],
    })
  );

  pages.push(
    buildOggPage({
      headerType: 0x00,
      granulePosition: 0n,
      serialNumber,
      pageSequence: pageSequence++,
      packets: [buildOpusTags()],
    })
  );

  try {
    let pendingPackets: Uint8Array[] = [];
    let pendingSegments = 0;
    let granulePosition = 0n;
    let lastReportedPct = -1;

    for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
      throwIfAborted(options.signal);

      const pcmView = new Int16Array(wasm.memory.buffer, pcmPtr, frameSize * channels);
      const startSample = frameIdx * frameSize;

      for (let i = 0; i < frameSize; i++) {
        const sampleIdx = startSample + i;
        for (let ch = 0; ch < channels; ch++) {
          const raw = sampleIdx < totalSamples ? normalized[ch][sampleIdx] : 0;
          const clamped = Math.max(-1, Math.min(1, raw));
          pcmView[i * channels + ch] = clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);
        }
      }

      const encodedLen = wasm.opus_wasm_encode(
        encoder,
        pcmPtr,
        frameSize,
        outPtr,
        MAX_PACKET_BYTES
      );
      if (encodedLen < 0) {
        throw new Error(`opus_wasm_encode failed with code ${encodedLen}`);
      }

      const packet = new Uint8Array(wasm.memory.buffer, outPtr, encodedLen).slice();
      const segsForPacket = Math.floor(packet.length / 255) + 1;

      if (
        pendingPackets.length > 0 &&
        (pendingPackets.length >= MAX_PACKETS_PER_PAGE ||
          pendingSegments + segsForPacket > MAX_SEGMENTS_PER_PAGE)
      ) {
        pages.push(
          buildOggPage({
            headerType: 0x00,
            granulePosition,
            serialNumber,
            pageSequence: pageSequence++,
            packets: pendingPackets,
          })
        );
        pendingPackets = [];
        pendingSegments = 0;
      }

      pendingPackets.push(packet);
      pendingSegments += segsForPacket;
      granulePosition += granulePerFrame;

      const pct = Math.min(100, Math.round(((frameIdx + 1) / totalFrames) * 100));
      if (pct !== lastReportedPct) {
        lastReportedPct = pct;
        options.onProgress?.(pct);
      }
    }

    pages.push(
      buildOggPage({
        headerType: 0x04, // EOS
        granulePosition,
        serialNumber,
        pageSequence: pageSequence++,
        packets: pendingPackets,
      })
    );

    return concatUint8Arrays(pages);
  } finally {
    wasm.opus_wasm_free(pcmPtr, pcmByteLen);
    wasm.opus_wasm_free(outPtr, MAX_PACKET_BYTES);
    wasm.opus_wasm_encoder_destroy(encoder);
  }
}

/** Wraps encoded Ogg/Opus bytes in a `Blob` with `audio/ogg; codecs=opus`. */
export function createOggOpusBlob(bytes: Uint8Array): Blob {
  return new Blob([new Uint8Array(bytes)], { type: "audio/ogg; codecs=opus" });
}

function isAudioFile(file: File): boolean {
  if (file.type.startsWith("audio/")) {
    return true;
  }
  if (file.type === "" && AUDIO_EXTENSIONS.test(file.name)) {
    return true;
  }
  return false;
}

async function readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === "function") {
    return file.arrayBuffer();
  }
  if (typeof FileReader !== "undefined") {
    return new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error ?? new Error("Failed to read file"));
      reader.readAsArrayBuffer(file);
    });
  }
  return new Response(file).arrayBuffer();
}

/**
 * Decodes an audio `File` via `AudioContext.decodeAudioData` and encodes it to Ogg/Opus.
 * Non-audio files (such as PDFs) are skipped and return `null`.
 */
export async function encodeAudioFileToOpus(
  file: File,
  options: OpusEncodeOptions
): Promise<Blob | null> {
  throwIfAborted(options.signal);

  if (!isAudioFile(file)) {
    return null;
  }

  const AudioCtx =
    typeof window !== "undefined"
      ? window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      : globalThis.AudioContext;

  if (!AudioCtx) {
    throw new Error("AudioContext is not available in this environment");
  }

  const audioCtx = new AudioCtx();
  try {
    const arrayBuffer = await readFileAsArrayBuffer(file);
    throwIfAborted(options.signal);

    const decoded = await audioCtx.decodeAudioData(arrayBuffer);
    throwIfAborted(options.signal);

    const channels: Float32Array[] = [];
    for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
      channels.push(decoded.getChannelData(ch));
    }

    const oggBytes = await encodePcmToOggOpus(channels, decoded.sampleRate, options);
    return createOggOpusBlob(oggBytes);
  } finally {
    await audioCtx.close().catch(() => undefined);
  }
}
