import { encodePcmToOggOpus } from "../audio/opus-wasm.encoder";

export interface OpusWorkerRequest {
  id: string;
  pcmChannels: Float32Array[];
  sampleRate: number;
  bitrateKbps: number;
  channels: 2;
}

export type OpusWorkerResponse =
  | { id: string; type: "progress"; progress: number }
  | { id: string; type: "done"; buffer: ArrayBuffer }
  | { id: string; type: "error"; error: string };

export async function handleOpusWorkerMessage(
  request: OpusWorkerRequest,
  postMessageFn: (message: OpusWorkerResponse, transfer?: Transferable[]) => void
): Promise<void> {
  const { id, pcmChannels, sampleRate, bitrateKbps, channels } = request;
  try {
    const encoded = await encodePcmToOggOpus(pcmChannels, sampleRate, {
      bitrateKbps,
      channels,
      onProgress: (progress) => {
        postMessageFn({ id, type: "progress", progress });
      },
    });
    const buffer = encoded.buffer.slice(
      encoded.byteOffset,
      encoded.byteOffset + encoded.byteLength
    ) as ArrayBuffer;
    postMessageFn({ id, type: "done", buffer }, [buffer]);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    postMessageFn({ id, type: "error", error: message });
  }
}

if (typeof self !== "undefined" && typeof self.postMessage === "function") {
  self.onmessage = (event: MessageEvent<OpusWorkerRequest>) => {
    void handleOpusWorkerMessage(event.data, (msg, transfer) => {
      if (transfer && transfer.length > 0) {
        self.postMessage(msg, { transfer });
      } else {
        self.postMessage(msg);
      }
    });
  };
}
