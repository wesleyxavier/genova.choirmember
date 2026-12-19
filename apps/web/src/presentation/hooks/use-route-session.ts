import { useEffect, useState } from "react";
import type { SessionSnapshot } from "@/domain/entities/session";
import { readSessionSnapshot } from "@/infrastructure/session/session-snapshot.storage";
import { fetchSession } from "@/infrastructure/session/session.api";
import {
  clearClientSession,
  isClientSessionFresh,
  setSessionAuthenticated,
  useClientSession,
} from "@/presentation/hooks/use-user-role";

/** A session confirmed by the API this recently is not asked again on the next navigation. */
export const ROUTE_SESSION_FRESH_MS = 30_000;

export interface RouteSession {
  /** False until the app knows who is signed in. */
  ready: boolean;
  session: SessionSnapshot;
}

/**
 * Tells the route guard who is signed in. It asks the API when the last answer is old.
 * When the network is down it uses the last session the API confirmed.
 */
export function useRouteSession(pathname: string): RouteSession {
  const client = useClientSession();
  const [ready, setReady] = useState(() => isClientSessionFresh(ROUTE_SESSION_FRESH_MS));

  useEffect(() => {
    if (isClientSessionFresh(ROUTE_SESSION_FRESH_MS)) {
      setReady(true);
      return;
    }

    let active = true;
    void fetchSession().then((result) => {
      if (!active) return;
      if (result.status === "authenticated") {
        setSessionAuthenticated(result.snapshot.role ?? "conductor", result.snapshot.mode ?? "conductor");
      } else if (result.status === "unauthenticated") {
        clearClientSession();
      } else {
        const snapshot = readSessionSnapshot();
        if (snapshot?.role && snapshot.mode) {
          setSessionAuthenticated(snapshot.role, snapshot.mode);
        } else {
          clearClientSession();
        }
      }
      setReady(true);
    });

    return () => {
      active = false;
    };
  }, [pathname]);

  return {
    ready,
    session: {
      authenticated: client.authenticated,
      role: client.accountRole,
      mode: client.authenticated ? client.mode : null,
    },
  };
}
