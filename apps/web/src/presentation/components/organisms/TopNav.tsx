"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useUserRole } from "@/application/hooks/use-user-role";
import type { UserRole } from "@/domain/constants/choir.constants";
import { useI18n } from "@/i18n/use-i18n";

export type NavTab = "home" | "repertoire" | "manage" | "settings";

export interface TopNavProps {
  active?: NavTab;
  role?: UserRole;
}

function resolveActiveTab(pathname: string | null): NavTab {
  if (pathname?.startsWith("/repertorio")) return "repertoire";
  if (pathname?.startsWith("/gerenciar")) return "manage";
  if (pathname?.startsWith("/configuracoes")) return "settings";
  return "home";
}

export function TopNav({ active, role }: TopNavProps) {
  const pathname = usePathname();
  const [hookRole] = useUserRole();
  const { t } = useI18n();

  const currentActive = active ?? resolveActiveTab(pathname);
  const currentRole = role ?? hookRole;

  const pill = (isActive: boolean) =>
    `px-4 py-2 rounded-full text-sm font-bold transition-colors ${
      isActive ? "bg-[#173F29] text-white" : "text-white/90 hover:bg-white/10"
    }`;

  const disabledPill =
    "px-4 py-2 rounded-full text-sm font-bold text-white/45 cursor-not-allowed";

  return (
    <nav aria-label="Main navigation" className="hidden md:flex items-center gap-1.5">
      <Link href="/" className={pill(currentActive === "home")}>
        {t.nav.home}
      </Link>
      <Link href="/repertorio" className={pill(currentActive === "repertoire")}>
        {t.nav.repertoire}
      </Link>
      <button type="button" disabled aria-disabled="true" title={t.nav.soon} className={disabledPill}>
        {t.nav.train}
      </button>
      <button type="button" disabled aria-disabled="true" title={t.nav.soon} className={disabledPill}>
        {t.nav.challenges}
      </button>
      {currentRole === "conductor" ? (
        <>
          <Link href="/gerenciar" className={pill(currentActive === "manage")}>
            {t.nav.manage}
          </Link>
          <Link href="/configuracoes" className={pill(currentActive === "settings")}>
            {t.nav.settings}
          </Link>
        </>
      ) : (
        <button type="button" disabled aria-disabled="true" title={t.nav.soon} className={disabledPill}>
          {t.nav.profile}
        </button>
      )}
    </nav>
  );
}
