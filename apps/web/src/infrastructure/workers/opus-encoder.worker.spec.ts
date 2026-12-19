import { afterEach, describe, expect, it, vi } from "vitest";
import { encodeAudioFileToOpus, loadOpusWasm, resetOpusWasmCache } from "../audio/opus-wasm.encoder";
import {
  handleOpusWorkerMessage,
  type OpusWorkerRequest,
  type OpusWorkerResponse,
} from "./opus-encoder.worker";

afterEach(() => {
  resetOpusWasmCache();
  vi.unstubAllGlobals();
});

describe("opus encoder worker (UC-09)", () => {
  it("rejects a bitrate above 96 kbps and answers with an error message", async () => {
    const messages: OpusWorkerResponse[] = [];
    const request: OpusWorkerRequest = {
      id: "job-1",
      pcmChannels: [new Float32Array(960)],
      sampleRate: 48000,
      bitrateKbps: 128,
      channels: 2,
    };

    await handleOpusWorkerMessage(request, (message) => messages.push(message));

    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatchObject({ id: "job-1", type: "error" });
    expect((messages[0] as { error: string }).error).toContain("96 kbps");
  });

  it("names the .wasm path when the file answers 404", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("missing", { status: 404 })));

    await expect(loadOpusWasm()).rejects.toThrow("/wasm/opus_encoder.wasm");
  });

  it("names the .wasm path when the request fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    await expect(loadOpusWasm()).rejects.toThrow("/wasm/opus_encoder.wasm");
  });

  it("retries the download after a failure", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("missing", { status: 404 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(loadOpusWasm()).rejects.toThrow();
    await expect(loadOpusWasm()).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("refuses a .txt file without starting the encoder", async () => {
    const file = new File(["not audio"], "notes.txt", { type: "text/plain" });
    const result = await encodeAudioFileToOpus(file, { bitrateKbps: 64, channels: 2 });

    expect(result).toBeNull();
  });

  it("stops when the AbortSignal is already triggered", async () => {
    const controller = new AbortController();
    controller.abort();
    const file = new File(["x"], "song.wav", { type: "audio/wav" });

    await expect(
      encodeAudioFileToOpus(file, { bitrateKbps: 64, channels: 2, signal: controller.signal })
    ).rejects.toMatchObject({ name: "AbortError" });
  });
});
