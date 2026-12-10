"use client";

import { useEffect, useState } from "react";
import type { UserRole } from "@/domain/constants/choir.constants";
import { getUserRole } from "@/infrastructure/config/env";

const STORAGE_KEY = "choirmember_view_role";
const EVENT_NAME = "choirmember-role-change";

export function useUserRole(): [UserRole, () => void] {
  const [role, setRole] = useState<UserRole>(() => getUserRole());

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "regente" || saved === "coralista") {
      setRole(saved);
    }

    const onChange = () => {
      const next = window.localStorage.getItem(STORAGE_KEY);
      if (next === "regente" || next === "coralista") {
        setRole(next);
      }
    };
    window.addEventListener(EVENT_NAME, onChange);
    return () => window.removeEventListener(EVENT_NAME, onChange);
  }, []);

  function toggleRole() {
    const next: UserRole = role === "regente" ? "coralista" : "regente";
    window.localStorage.setItem(STORAGE_KEY, next);
    setRole(next);
    window.dispatchEvent(new Event(EVENT_NAME));
  }

  return [role, toggleRole];
}
