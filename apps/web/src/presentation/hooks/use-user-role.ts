import { useCallback, useEffect, useState } from "react";
import { OPEN_PIN_MODAL_EVENT, SESSION_CHANGE_EVENT } from "@/domain/constants/session.constants";
import type { UserRole } from "@/domain/constants/choir.constants";
import type { SessionAccountRole } from "@/domain/entities/session";
import { apiFetch } from "@/infrastructure/http/api-fetch";
import { writeSessionSnapshot } from "@/infrastructure/session/session-snapshot.storage";
import { openConfirmDialog } from "@/presentation/components/molecules/ConfirmDialog";
import { useRouter } from "@/presentation/hooks/use-router";

export { OPEN_PIN_MODAL_EVENT };

export interface ClientSessionState {
  authenticated: boolean;
  accountRole: SessionAccountRole | null;
  mode: UserRole;
  /** When the API says the session ends, in epoch milliseconds. Known after a validation. */
  expiresAt?: number | null;
}

let verifiedAt = 0;

/** True when the app got or confirmed the session less than `maxAgeMs` ago. */
export function isClientSessionFresh(maxAgeMs: number, now: number = Date.now()): boolean {
  return verifiedAt > 0 && now - verifiedAt < maxAgeMs;
}

let cachedSession: ClientSessionState = {
  authenticated: false,
  accountRole: null,
  mode: "chorister",
};

let unsavedChangesCount = 0;

export function setHasUnsavedChanges(dirty: boolean): () => void {
  if (!dirty) return () => {};
  unsavedChangesCount += 1;
  let released = false;
  return () => {
    if (!released) {
      released = true;
      unsavedChangesCount = Math.max(0, unsavedChangesCount - 1);
    }
  };
}

export function hasUnsavedChanges(): boolean {
  return unsavedChangesCount > 0;
}

function broadcastSession(next: ClientSessionState) {
  cachedSession = next;
  verifiedAt = Date.now();
  writeSessionSnapshot({
    authenticated: next.authenticated,
    role: next.accountRole,
    mode: next.authenticated ? next.mode : null,
  });
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<ClientSessionState>(SESSION_CHANGE_EVENT, { detail: next })
    );
  }
}

export function getClientSession(): ClientSessionState {
  return cachedSession;
}

export function setSessionAuthenticated(
  accountRole: SessionAccountRole = "conductor",
  mode: UserRole = "conductor"
): void {
  broadcastSession({ authenticated: true, accountRole, mode });
}

export function setConductorAuthenticated(): void {
  setSessionAuthenticated("conductor", "conductor");
}

export function clearClientSession(): void {
  broadcastSession({ authenticated: false, accountRole: null, mode: "chorister" });
}

/** Keeps the session end that the API reported, without changing who is signed in. */
export function setClientSessionExpiresAt(expiresAt: number | null): void {
  if (!cachedSession.authenticated) return;
  cachedSession = { ...cachedSession, expiresAt };
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<ClientSessionState>(SESSION_CHANGE_EVENT, { detail: cachedSession })
    );
  }
}

/** The session the app holds right now. It follows login, logout and mode changes. */
export function useClientSession(): ClientSessionState {
  const [session, setSession] = useState<ClientSessionState>(cachedSession);

  useEffect(() => {
    const onSessionChange = (event: Event) => {
      const custom = event as CustomEvent<ClientSessionState>;
      setSession(custom.detail ?? cachedSession);
    };
    window.addEventListener(SESSION_CHANGE_EVENT, onSessionChange);
    setSession(cachedSession);
    return () => window.removeEventListener(SESSION_CHANGE_EVENT, onSessionChange);
  }, []);

  return session;
}

export function useAuthSession(unsavedPrompt?: string) {
  const router = useRouter();
  const [session, setSession] = useState<ClientSessionState>(cachedSession);
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    let active = true;

    const onSessionChange = (event: Event) => {
      const custom = event as CustomEvent<ClientSessionState>;
      if (custom.detail) {
        setSession(custom.detail);
      } else {
        setSession(cachedSession);
      }
    };

    window.addEventListener(SESSION_CHANGE_EVENT, onSessionChange);

    apiFetch("/api/auth/session", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            authenticated?: boolean;
            role?: SessionAccountRole | null;
            mode?: UserRole | null;
          } | null
        ) => {
          if (!active) return;
          setVerified(true);
          if (!data) return;
          const next: ClientSessionState = data.authenticated
            ? {
                authenticated: true,
                accountRole: data.role ?? "conductor",
                mode: data.mode ?? "conductor",
              }
            : { authenticated: false, accountRole: null, mode: "chorister" };
          broadcastSession(next);
        }
      )
      .catch(() => {
        if (active) setVerified(true);
      });

    return () => {
      active = false;
      window.removeEventListener(SESSION_CHANGE_EVENT, onSessionChange);
    };
  }, []);

  const switchMode = useCallback(
    async (nextMode: UserRole) => {
      if (!session.authenticated) {
        router.push("/entrar");
        return;
      }
      if (session.accountRole !== "conductor" || nextMode === session.mode) {
        return;
      }
      if (
        hasUnsavedChanges() &&
        !(await openConfirmDialog({
          message:
            unsavedPrompt ?? "Você tem alterações não salvas. Sair sem salvar?",
          tone: "danger",
        }))
      ) {
        return;
      }
      try {
        const res = await apiFetch("/api/auth/mode", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: nextMode }),
        });
        if (res.ok) {
          broadcastSession({
            authenticated: true,
            accountRole: session.accountRole,
            mode: nextMode,
          });
          router.push("/");
        } else if (res.status === 401) {
          router.push("/entrar");
        }
      } catch {
        // Keep current state when offline
      }
    },
    [router, session.authenticated, session.accountRole, session.mode, unsavedPrompt]
  );

  const logout = useCallback(async () => {
    clearClientSession();
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Cookie cleared locally when possible
    }
    router.push("/entrar");
  }, [router]);

  const toggleRole = useCallback(() => {
    if (!session.authenticated) {
      router.push("/entrar");
      return;
    }
    const nextMode: UserRole =
      session.mode === "conductor" ? "chorister" : "conductor";
    void switchMode(nextMode);
  }, [router, session.authenticated, session.mode, switchMode]);

  return {
    ...session,
    verified,
    switchMode,
    logout,
    toggleRole,
  };
}

/** The third value is false until the session check has answered (or failed). */
export function useUserRole(): [UserRole, () => void, boolean] {
  const { mode, toggleRole, verified } = useAuthSession();
  return [mode, toggleRole, verified];
}

/** Resets the session held in memory. Only for tests. */
export function resetClientSessionForTests(): void {
  cachedSession = { authenticated: false, accountRole: null, mode: "chorister" };
  verifiedAt = 0;
}
