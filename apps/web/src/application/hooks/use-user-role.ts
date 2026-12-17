"use client";

import { useEffect, useState } from "react";
import type { UserRole } from "@/domain/constants/choir.constants";

const ROLE_CHANGE_EVENT = "choirmember-role-change";
export const OPEN_PIN_MODAL_EVENT = "choirmember-open-pin-modal";

let cachedRole: UserRole = "chorister";

function broadcastRole(next: UserRole) {
  cachedRole = next;
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<UserRole>(ROLE_CHANGE_EVENT, { detail: next })
    );
  }
}

export function setConductorAuthenticated(): void {
  broadcastRole("conductor");
}

export function useUserRole(): [UserRole, () => void] {
  const [role, setRole] = useState<UserRole>(cachedRole);

  useEffect(() => {
    let active = true;

    const onRoleChange = (event: Event) => {
      const custom = event as CustomEvent<UserRole>;
      if (custom.detail === "conductor" || custom.detail === "chorister") {
        setRole(custom.detail);
      } else {
        setRole(cachedRole);
      }
    };

    window.addEventListener(ROLE_CHANGE_EVENT, onRoleChange);

    fetch("/api/auth/pin", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { authenticated?: boolean } | null) => {
        if (!active || !data) return;
        const verifiedRole: UserRole = data.authenticated
          ? "conductor"
          : "chorister";
        if (verifiedRole !== cachedRole) {
          broadcastRole(verifiedRole);
        } else {
          setRole(verifiedRole);
        }
      })
      .catch(() => {
        // Keep current/default chorister role if auth check fails
      });

    return () => {
      active = false;
      window.removeEventListener(ROLE_CHANGE_EVENT, onRoleChange);
    };
  }, []);

  function toggleRole() {
    if (role === "conductor") {
      broadcastRole("chorister");
      void fetch("/api/auth/logout", { method: "POST" }).catch(() => {
        // Local state already reset to chorister
      });
      return;
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(OPEN_PIN_MODAL_EVENT));
    }
  }

  return [role, toggleRole];
}
