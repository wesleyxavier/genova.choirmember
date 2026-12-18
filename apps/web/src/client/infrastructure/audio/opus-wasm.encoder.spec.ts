import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  computeOggCrc32,
  encodeAudioFileToOpus,
  encodePcmToOggOpus,
  resetOpusWasmCache,
  setOpusWasmExportsForTest,
  type OpusWasmExports,
} from "./opus-wasm.encoder";
import {
  handleOpusWorkerMessage,
  type OpusWorkerResponse,
} from "./opus-encoder.worker";
import { resolveTargetBitrateKbps } from "@/client/presentation/lib/audio-opus.client";

function createMockWasmExports(): {
  exports: OpusWasmExports;
  allocMock: ReturnType<typeof vi.fn>;
  freeMock: ReturnType<typeof vi.fn>;
  createMock: ReturnType<typeof vi.fn>;
  setBitrateMock: ReturnType<typeof vi.fn>;
  encodeMock: ReturnType<typeof vi.fn>;
  destroyMock: ReturnType<typeof vi.fn>;
} {
  const memory = new WebAssembly.Memory({ initial: 2 });
  let nextOffset = 1024;

  const allocMock = vi.fn((size: number) => {
    const ptr = nextOffset;
    nextOffset += size + 16;
    return ptr;
  });
  const freeMock = vi.fn();
  const createMock = vi.fn(() => 42);
  const setBitrateMock = vi.fn(() => 0);
  const encodeMock = vi.fn(
    (
      _enc: number,
      _pcmPtr: number,
      _frameSize: number,
      outPtr: number,
      _maxOutBytes: number
    ) => {
      const out = new Uint8Array(memory.buffer, outPtr, 4);
      out.set([0xf8, 0xff, 0xfe, 0x01]);
      return 4;
    }
  );
  const destroyMock = vi.fn();

  return {
    exports: {
      memory,
      opus_wasm_alloc: allocMock,
      opus_wasm_free: freeMock,
      opus_wasm_encoder_create: createMock,
      opus_wasm_set_bitrate: setBitrateMock,
      opus_wasm_encode: encodeMock,
      opus_wasm_encoder_destroy: destroyMock,
    },
    allocMock,
    freeMock,
    createMock,
    setBitrateMock,
    encodeMock,
    destroyMock,
  };
}

function parseOggPages(bytes: Uint8Array): Array<{
  headerType: number;
  granulePosition: bigint;
  pageSequence: number;
  crcValid: boolean;
  payload: Uint8Array;
}> {
  const pages: Array<{
    headerType: number;
    granulePosition: bigint;
    pageSequence: number;
    crcValid: boolean;
    payload: Uint8Array;
  }> = [];

  let offset = 0;
  while (offset < bytes.length) {
    const magic = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3]
    );
    expect(magic).toBe("OggS");

    const view = new DataView(bytes.buffer, bytes.byteOffset + offset);
    const headerType = view.getUint8(5);
    const granulePosition = view.getBigUint64(6, true);
    const pageSequence = view.getUint32(18, true);
    const storedCrc = view.getUint32(22, true);
    const segmentCount = view.getUint8(26);

    let payloadLen = 0;
    for (let i = 0; i < segmentCount; i++) {
      payloadLen += bytes[offset + 27 + i];
    }
    const pageLen = 27 + segmentCount + payloadLen;
    const pageCopy = bytes.slice(offset, offset + pageLen);
    const copyView = new DataView(pageCopy.buffer);
    copyView.setUint32(22, 0, true);
    const computedCrc = computeOggCrc32(pageCopy);

    pages.push({
      headerType,
      granulePosition,
      pageSequence,
      crcValid: storedCrc === computedCrc,
      payload: bytes.slice(offset + 27 + segmentCount, offset + pageLen),
    });

    offset += pageLen;
  }

  return pages;
}

describe("opus-wasm.encoder", () => {
  beforeEach(() => {
    resetOpusWasmCache();
  });

  afterEach(() => {
    resetOpusWasmCache();
    vi.unstubAllGlobals();
  });

  it("encodes Float32 PCM to valid Ogg/Opus with OpusHead, OpusTags, and CRC32", async () => {
    const mock = createMockWasmExports();
    setOpusWasmExportsForTest(mock.exports);

    const pcm = new Float32Array(4800); // 100ms at 48kHz (5 frames of 20ms)
    for (let i = 0; i < pcm.length; i++) {
      pcm[i] = Math.sin((2 * Math.PI * 440 * i) / 48000) * 0.5;
    }

    const progressValues: number[] = [];
    const oggBytes = await encodePcmToOggOpus([pcm], 48000, {
      bitrateKbps: 96,
      channels: 2,
      onProgress: (pct) => progressValues.push(pct),
    });

    const pages = parseOggPages(oggBytes);
    expect(pages.length).toBe(3);
    expect(pages.every((p) => p.crcValid)).toBe(true);

    // Page 0: OpusHead (BOS)
    expect(pages[0].headerType).toBe(0x02);
    expect(pages[0].pageSequence).toBe(0);
    expect(new TextDecoder().decode(pages[0].payload.slice(0, 8))).toBe("OpusHead");
    expect(pages[0].payload[8]).toBe(1); // version
    expect(pages[0].payload[9]).toBe(2); // channels (stereo)

    // Page 1: OpusTags
    expect(pages[1].headerType).toBe(0x00);
    expect(pages[1].pageSequence).toBe(1);
    expect(new TextDecoder().decode(pages[1].payload.slice(0, 8))).toBe("OpusTags");

    // Page 2: Audio data (EOS)
    expect(pages[2].headerType).toBe(0x04);
    expect(pages[2].pageSequence).toBe(2);
    expect(pages[2].granulePosition).toBe(4800n);

    expect(progressValues[progressValues.length - 1]).toBe(100);
    expect(mock.createMock).toHaveBeenCalledWith(48000, 2, 2049);
    expect(mock.setBitrateMock).toHaveBeenCalledWith(42, 96000);
    expect(mock.encodeMock).toHaveBeenCalledTimes(5);
    expect(mock.freeMock).toHaveBeenCalledTimes(2);
    expect(mock.destroyMock).toHaveBeenCalledWith(42);
  });

  it("aborts encoding when AbortSignal is triggered", async () => {
    const mock = createMockWasmExports();
    setOpusWasmExportsForTest(mock.exports);

    const controller = new AbortController();
    controller.abort();

    const pcm = new Float32Array(960);
    await expect(
      encodePcmToOggOpus([pcm], 48000, {
        bitrateKbps: 96,
        channels: 2,
        signal: controller.signal,
      })
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(mock.createMock).not.toHaveBeenCalled();
  });

  it("rejects mono encoding when channels=1 is forced", async () => {
    const pcm = new Float32Array(960);
    await expect(
      encodePcmToOggOpus([pcm], 48000, {
        bitrateKbps: 96,
        channels: 1 as unknown as 2,
      })
    ).rejects.toThrow("Mono Opus encoding is disabled");
  });

  it("skips non-audio files such as PDFs in encodeAudioFileToOpus", async () => {
    const pdfFile = new File(["%PDF-1.4"], "score.pdf", { type: "application/pdf" });
    const result = await encodeAudioFileToOpus(pdfFile, {
      bitrateKbps: 96,
      channels: 2,
    });
    expect(result).toBeNull();
  });

  it("decodes audio files via AudioContext.decodeAudioData and returns an Ogg/Opus Blob", async () => {
    const mock = createMockWasmExports();
    setOpusWasmExportsForTest(mock.exports);

    const pcm = new Float32Array(1920);
    const closeMock = vi.fn().mockResolvedValue(undefined);
    const decodeAudioDataMock = vi.fn().mockResolvedValue({
      sampleRate: 48000,
      numberOfChannels: 1,
      getChannelData: () => pcm,
    });

    vi.stubGlobal(
      "AudioContext",
      vi.fn().mockImplementation(() => ({
        decodeAudioData: decodeAudioDataMock,
        close: closeMock,
      }))
    );

    const wavFile = new File([new Uint8Array(16)], "soprano.wav", {
      type: "audio/wav",
    });
    const blob = await encodeAudioFileToOpus(wavFile, {
      bitrateKbps: 96,
      channels: 2,
    });

    expect(blob).not.toBeNull();
    expect(blob?.type).toBe("audio/ogg; codecs=opus");
    expect(decodeAudioDataMock).toHaveBeenCalledTimes(1);
    expect(closeMock).toHaveBeenCalledTimes(1);
  });

  it("handles worker messages by posting progress and done with transferable buffer", async () => {
    const mock = createMockWasmExports();
    setOpusWasmExportsForTest(mock.exports);

    const messages: OpusWorkerResponse[] = [];
    const transfers: Transferable[][] = [];

    await handleOpusWorkerMessage(
      {
        id: "job-1",
        pcmChannels: [new Float32Array(960)],
        sampleRate: 48000,
        bitrateKbps: 96,
        channels: 2,
      },
      (msg, transfer) => {
        messages.push(msg);
        if (transfer) transfers.push(transfer);
      }
    );

    const progressMsgs = messages.filter((m) => m.type === "progress");
    const doneMsgs = messages.filter((m) => m.type === "done");
    expect(progressMsgs.length).toBeGreaterThan(0);
    expect(doneMsgs.length).toBe(1);
    if (doneMsgs[0].type === "done") {
      expect(doneMsgs[0].buffer.byteLength).toBeGreaterThan(0);
    }
    expect(transfers.length).toBe(1);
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

  it("rejects bitrates above 96 kbps", async () => {
    const pcm = new Float32Array(960);
    await expect(
      encodePcmToOggOpus([pcm], 48000, { bitrateKbps: 128, channels: 2 })
    ).rejects.toThrow("max allowed is 96 kbps");
  });

  it("configures lower bitrate cleanly in the compiled opus_encoder.wasm binary", async () => {
    const wasmBytes = readFileSync(
      resolve(process.cwd(), "public/wasm/opus_encoder.wasm")
    );
    const { instance } = await WebAssembly.instantiate(wasmBytes, {});
    const realWasm = instance.exports as unknown as OpusWasmExports;
    setOpusWasmExportsForTest(realWasm);

    const pcm = new Float32Array(24_000); // 0.5s at 48kHz
    for (let i = 0; i < pcm.length; i++) {
      pcm[i] = Math.sin((2 * Math.PI * 440 * i) / 48000) * 0.4;
    }

    const lowRate = await encodePcmToOggOpus([pcm], 48000, {
      bitrateKbps: 32,
      channels: 2,
    });
    const maxRate = await encodePcmToOggOpus([pcm], 48000, {
      bitrateKbps: 96,
      channels: 2,
    });

    expect(parseOggPages(lowRate)[0].payload[9]).toBe(2);
    expect(parseOggPages(maxRate)[0].payload[9]).toBe(2);
    expect(lowRate.byteLength).toBeLessThan(maxRate.byteLength);
  });
});
