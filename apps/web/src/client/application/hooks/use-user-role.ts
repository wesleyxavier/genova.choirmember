"use client";

import { useCallback, useEffect, useState } from "react";
import type { UserRole } from "@/shared/domain/constants/choir.constants";
import type { SessionAccountRole } from "@/server/auth/session-edge";
import { openConfirmDialog } from "@/client/presentation/components/molecules/ConfirmDialog";

const SESSION_CHANGE_EVENT = "choirmember-session-change";
export const OPEN_PIN_MODAL_EVENT = "choirmember-open-pin-modal";

export interface ClientSessionState {
  authenticated: boolean;
  accountRole: SessionAccountRole | null;
  mode: UserRole;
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
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<ClientSessionState>(SESSION_CHANGE_EVENT, { detail: next })
    );
  }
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

export function useAuthSession(unsavedPrompt?: string) {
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

    fetch("/api/auth/session", { cache: "no-store" })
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
        if (typeof window !== "undefined") {
          window.location.assign("/entrar");
        }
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
        const res = await fetch("/api/auth/mode", {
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
          if (typeof window !== "undefined") {
            window.location.assign("/");
          }
        } else if (res.status === 401 && typeof window !== "undefined") {
          window.location.assign("/entrar");
        }
      } catch {
        // Keep current state when offline
      }
    },
    [session.authenticated, session.accountRole, session.mode, unsavedPrompt]
  );

  const logout = useCallback(async () => {
    clearClientSession();
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Cookie cleared locally when possible
    }
    if (typeof window !== "undefined") {
      window.location.assign("/entrar");
    }
  }, []);

  const toggleRole = useCallback(() => {
    if (!session.authenticated) {
      if (typeof window !== "undefined") {
        window.location.assign("/entrar");
      }
      return;
    }
    const nextMode: UserRole =
      session.mode === "conductor" ? "chorister" : "conductor";
    void switchMode(nextMode);
  }, [session.authenticated, session.mode, switchMode]);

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
