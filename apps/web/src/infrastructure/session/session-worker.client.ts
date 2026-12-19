import type { ClientMode } from "@/domain/entities/session";
import type { SessionWorkerRequest, SessionWorkerResponse } from "../workers/session.worker";

export interface SessionWorkerClient {
  /** Tells the worker that the user acted, so it validates the session. */
  notifyUserAction(): void;
  dispose(): void;
}

export interface SessionWorkerClientOptions {
  clientMode: ClientMode;
  apiBaseUrl: string;
  onResponse: (response: SessionWorkerResponse) => void;
}

/** Starts `session.worker.ts`. Returns null where Web Workers do not exist. */
export function createSessionWorkerClient(options: SessionWorkerClientOptions): SessionWorkerClient | null {
  if (typeof Worker === "undefined") return null;

  const worker = new Worker(new URL("../workers/session.worker.ts", import.meta.url), {
    type: "module",
  });
  worker.onmessage = (event: MessageEvent<SessionWorkerResponse>) => options.onResponse(event.data);
  const send = (request: SessionWorkerRequest) => worker.postMessage(request);
  send({ type: "init", clientMode: options.clientMode, apiBaseUrl: options.apiBaseUrl });

  return {
    notifyUserAction: () => send({ type: "userAction" }),
    dispose: () => worker.terminate(),
  };
}

/** Lets an action through at most once per window. */
export function createActionThrottle(
  windowMs: number,
  now: () => number = () => Date.now()
): () => boolean {
  let lastAllowedAt = Number.NEGATIVE_INFINITY;
  return () => {
    const current = now();
    if (current - lastAllowedAt < windowMs) return false;
    lastAllowedAt = current;
    return true;
  };
}
