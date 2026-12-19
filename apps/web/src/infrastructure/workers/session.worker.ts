import type { ClientMode } from "@/domain/entities/session";
import { SESSION_PENDING_LOGOUT_AFTER_MS } from "@/domain/constants/session.constants";
import { resolveApiUrl } from "../config/runtime-config";
import { IndexedDbSessionStateStore, type SessionStateStore } from "../session/session-state.store";
import { fetchSession, type SessionFetchResult } from "../session/session.api";

export type SessionWorkerRequest =
  | { type: "init"; clientMode: ClientMode; apiBaseUrl: string }
  | { type: "userAction" };

export type SessionWorkerResponse =
  | { type: "ready" }
  | { type: "ok"; expiresAt: number | null }
  | { type: "renewed"; expiresAt: number }
  | { type: "sessionExpired" }
  | { type: "networkError" }
  | { type: "pendingLogout" };

export interface SessionWatcherDependencies {
  validate: () => Promise<SessionFetchResult>;
  store: SessionStateStore;
  now?: () => number;
}

export interface SessionWatcher {
  handle(request: SessionWorkerRequest): Promise<SessionWorkerResponse>;
}

/**
 * Validates the session when the user acts. The API decides when the session expires or
 * renews. A network failure never logs the user out by itself. Only the web client locks
 * the screen after 2 hours without a successful validation.
 */
export function createSessionWatcher(dependencies: SessionWatcherDependencies): SessionWatcher {
  const { validate, store } = dependencies;
  const now = dependencies.now ?? (() => Date.now());
  let clientMode: ClientMode = "web";
  let knownExpiresAt: number | null = null;

  async function lastValidationOrNow(): Promise<number> {
    const stored = await store.getLastSuccessfulValidationAt();
    if (stored !== null) return stored;
    const current = now();
    await store.setLastSuccessfulValidationAt(current);
    return current;
  }

  async function onNetworkFailure(): Promise<SessionWorkerResponse> {
    if (clientMode !== "web") return { type: "networkError" };
    const lastValidation = await lastValidationOrNow();
    if (now() - lastValidation > SESSION_PENDING_LOGOUT_AFTER_MS) {
      await store.setPendingLogout(true);
      return { type: "pendingLogout" };
    }
    return { type: "networkError" };
  }

  return {
    async handle(request) {
      if (request.type === "init") {
        clientMode = request.clientMode;
        await lastValidationOrNow();
        return (await store.isPendingLogout()) ? { type: "pendingLogout" } : { type: "ready" };
      }

      const result = await validate();

      if (result.status === "unauthenticated") {
        knownExpiresAt = null;
        await store.setPendingLogout(false);
        return { type: "sessionExpired" };
      }

      if (result.status === "network-error") {
        return onNetworkFailure();
      }

      await store.setLastSuccessfulValidationAt(now());
      const previous = knownExpiresAt;
      knownExpiresAt = result.expiresAt ?? previous;
      if (result.expiresAt !== null && previous !== null && result.expiresAt > previous) {
        return { type: "renewed", expiresAt: result.expiresAt };
      }
      return { type: "ok", expiresAt: result.expiresAt };
    },
  };
}

interface SessionWorkerScope {
  fetch: typeof fetch;
  onmessage: ((event: MessageEvent<SessionWorkerRequest>) => void) | null;
  postMessage(message: SessionWorkerResponse): void;
}

/** Wires the watcher to the worker messages. */
function startSessionWorker(scope: SessionWorkerScope): void {
  let apiBaseUrl = "";
  const watcher = createSessionWatcher({
    store: new IndexedDbSessionStateStore(),
    validate: () =>
      fetchSession((input, init) =>
        scope.fetch(typeof input === "string" ? resolveApiUrl(input, apiBaseUrl) : input, {
          ...init,
          credentials: apiBaseUrl ? "include" : "same-origin",
        })
      ),
  });

  scope.onmessage = (event) => {
    if (event.data.type === "init") apiBaseUrl = event.data.apiBaseUrl;
    void watcher
      .handle(event.data)
      .then((response) => scope.postMessage(response))
      .catch(() => scope.postMessage({ type: "networkError" }));
  };
}

// Runs only inside a Web Worker, so tests can import the file without side effects.
const workerGlobals = globalThis as unknown as { WorkerGlobalScope?: new () => object };
if (typeof workerGlobals.WorkerGlobalScope === "function" && self instanceof workerGlobals.WorkerGlobalScope) {
  startSessionWorker(self as unknown as SessionWorkerScope);
}
