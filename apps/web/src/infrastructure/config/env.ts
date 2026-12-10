import type { UserRole } from "@/domain/constants/choir.constants";

export function getUserRole(): UserRole {
  const raw = process.env.NEXT_PUBLIC_USER_ROLE?.trim().toLowerCase();
  if (raw === "coralista") return "coralista";
  return "regente";
}

export const DEFAULT_CORAL_SLUG =
  process.env.NEXT_PUBLIC_DEFAULT_CORAL_SLUG?.trim() || "ipb-jardim-alvorada";

export const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";
