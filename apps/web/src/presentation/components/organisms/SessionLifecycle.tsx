import { useCallback, useEffect, useMemo, useState } from "react";
import { SESSION_USER_ACTION_THROTTLE_MS } from "@/domain/constants/session.constants";
import { getRuntimeConfig } from "@/infrastructure/config/runtime-config";
import { detectClientMode } from "@/infrastructure/session/client-mode";
import { postLogout } from "@/infrastructure/session/session.api";
import {
  IndexedDbSessionStateStore,
  type SessionStateStore,
} from "@/infrastructure/session/session-state.store";
import {
  createActionThrottle,
  createSessionWorkerClient,
  type SessionWorkerClient,
  type SessionWorkerClientOptions,
} from "@/infrastructure/session/session-worker.client";
import type { SessionWorkerResponse } from "@/infrastructure/workers/session.worker";
import {
  clearClientSession,
  setClientSessionExpiresAt,
  useClientSession,
} from "@/presentation/hooks/use-user-role";
import { useRouter } from "@/presentation/hooks/use-router";
import { SessionLockOverlay } from "@/presentation/components/organisms/SessionLockOverlay";

export const SESSION_EXPIRED_PATH = "/entrar?expired=1";

const USER_ACTION_EVENTS = ["pointerdown", "keydown"] as const;

export interface SessionLifecycleProps {
  createWorkerClient?: (options: SessionWorkerClientOptions) => SessionWorkerClient | null;
  store?: SessionStateStore;
  logout?: () => Promise<void>;
}

/**
 * Renders nothing but the lock overlay. While someone is signed in, a user action
 * (click or key) asks `session.worker.ts` to validate the session off the main thread.
 * Background tabs without action do not count as activity.
 */
export function SessionLifecycle({
  createWorkerClient = createSessionWorkerClient,
  store: providedStore,
  logout: providedLogout,
}: SessionLifecycleProps) {
  const router = useRouter();
  const { authenticated } = useClientSession();
  const store = useMemo(() => providedStore ?? new IndexedDbSessionStateStore(), [providedStore]);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    let active = true;
    store
      .isPendingLogout()
      .then((pending) => {
        if (active && pending) setLocked(true);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [store]);

  useEffect(() => {
    if (!authenticated) return;

    const onResponse = (response: SessionWorkerResponse) => {
      if (response.type === "sessionExpired") {
        clearClientSession();
        router.replace(SESSION_EXPIRED_PATH);
      } else if (response.type === "pendingLogout") {
        setLocked(true);
      } else if (response.type === "renewed" || response.type === "ok") {
        setClientSessionExpiresAt(response.expiresAt);
      }
    };

    const client = createWorkerClient({
      clientMode: detectClientMode(),
      apiBaseUrl: getRuntimeConfig().apiBaseUrl,
      onResponse,
    });
    if (!client) return;

    const allow = createActionThrottle(SESSION_USER_ACTION_THROTTLE_MS);
    const onUserAction = () => {
      if (allow()) client.notifyUserAction();
    };
    for (const name of USER_ACTION_EVENTS) {
      window.addEventListener(name, onUserAction, { capture: true, passive: true });
    }

    return () => {
      for (const name of USER_ACTION_EVENTS) {
        window.removeEventListener(name, onUserAction, { capture: true });
      }
      client.dispose();
    };
  }, [authenticated, createWorkerClient, router]);

  const logout = useCallback(async () => {
    await (providedLogout ?? postLogout)();
    await store.setPendingLogout(false);
  }, [providedLogout, store]);

  const onLoggedOut = useCallback(() => {
    clearClientSession();
    setLocked(false);
    router.replace(SESSION_EXPIRED_PATH);
  }, [router]);

  return <SessionLockOverlay open={locked} logout={logout} onLoggedOut={onLoggedOut} />;
}
