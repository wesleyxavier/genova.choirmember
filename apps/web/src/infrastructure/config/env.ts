import type { UserRole } from "@/domain/constants/choir.constants";

export function getUserRole(): UserRole {
  const raw = process.env.NEXT_PUBLIC_USER_ROLE?.trim().toLowerCase();
  if (raw === "chorister" || raw === "coralista") return "chorister";
  return "conductor";
}

export const DEFAULT_CHOIR_SLUG =
  process.env.NEXT_PUBLIC_DEFAULT_CORAL_SLUG?.trim() || "ipb-jardim-alvorada";

export const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";
