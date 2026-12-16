"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart2, BookOpen, FolderCog, Home, Settings, Trophy, User } from "lucide-react";
import { useUserRole } from "@/application/hooks/use-user-role";
import type { UserRole } from "@/domain/constants/choir.constants";
import { useI18n } from "@/i18n/use-i18n";
import type { NavTab } from "./TopNav";

export interface BottomNavProps {
  active?: NavTab;
  role?: UserRole;
}

function resolveActiveTab(pathname: string | null): NavTab {
  if (pathname?.startsWith("/repertorio")) return "repertoire";
  if (pathname?.startsWith("/gerenciar")) return "manage";
  if (pathname?.startsWith("/configuracoes")) return "settings";
  return "home";
}

export function BottomNav({ active, role }: BottomNavProps) {
  const pathname = usePathname();
  const [hookRole] = useUserRole();
  const { t } = useI18n();

  const currentActive = active ?? resolveActiveTab(pathname);
  const currentRole = role ?? hookRole;

  const itemBase =
    "flex-1 flex flex-col items-center justify-center py-2 text-[11px] font-bold gap-0.5 min-h-[56px]";

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FCF8F2] border-t border-[#EADDCB] flex items-center"
    >
      <Link
        href="/"
        className={`${itemBase} ${currentActive === "home" ? "text-[#1F5236]" : "text-[#6B5B4B]"}`}
      >
        <Home className="w-5 h-5" />
        <span>{t.nav.home}</span>
      </Link>

      <Link
        href="/repertorio"
        className={`${itemBase} ${currentActive === "repertoire" ? "text-[#1F5236]" : "text-[#6B5B4B]"}`}
      >
        <BookOpen className="w-5 h-5" />
        <span>{t.nav.repertoire}</span>
      </Link>

      <button
        type="button"
        disabled
        aria-disabled="true"
        title={t.nav.soon}
        className={`${itemBase} text-[#6B5B4B]/45 cursor-not-allowed`}
      >
        <BarChart2 className="w-5 h-5" />
        <span>{t.nav.train}</span>
      </button>

      <button
        type="button"
        disabled
        aria-disabled="true"
        title={t.nav.soon}
        className={`${itemBase} text-[#6B5B4B]/45 cursor-not-allowed`}
      >
        <Trophy className="w-5 h-5" />
        <span>{t.nav.challenges}</span>
      </button>

      {currentRole === "conductor" ? (
        <>
          <Link
            href="/gerenciar"
            className={`${itemBase} ${currentActive === "manage" ? "text-[#1F5236]" : "text-[#6B5B4B]"}`}
          >
            <FolderCog className="w-5 h-5" />
            <span>{t.nav.manage}</span>
          </Link>
          <Link
            href="/configuracoes"
            className={`${itemBase} ${currentActive === "settings" ? "text-[#1F5236]" : "text-[#6B5B4B]"}`}
          >
            <Settings className="w-5 h-5" />
            <span>{t.nav.settings}</span>
          </Link>
        </>
      ) : (
        <button
          type="button"
          disabled
          aria-disabled="true"
          title={t.nav.soon}
          className={`${itemBase} text-[#6B5B4B]/45 cursor-not-allowed`}
        >
          <User className="w-5 h-5" />
          <span>{t.nav.profile}</span>
        </button>
      )}
    </nav>
  );
}
