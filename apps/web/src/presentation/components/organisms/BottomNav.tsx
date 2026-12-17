"use client";

import type { UserRole } from "@/domain/constants/choir.constants";
import type { NavTab } from "./TopNav";

export interface BottomNavProps {
  active?: NavTab;
  role?: UserRole;
}

export function BottomNav(_props: BottomNavProps) {
  // Etapa 1 uses the fixed 64px top bar + mobile top tabs + avatar menu (ux-design.md).
  return null;
}
