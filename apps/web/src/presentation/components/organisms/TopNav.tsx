"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useUserRole } from "@/application/hooks/use-user-role";
import type { UserRole } from "@/domain/constants/choir.constants";
import { useI18n } from "@/i18n/use-i18n";

export type NavTab =
  | "home"
  | "presentations"
  | "library"
  | "repertoire"
  | "notices"
  | "settings"
  | "trash"
  | "import"
  | "manage";

export interface TopNavProps {
  active?: NavTab;
  role?: UserRole;
}

function resolveActiveTab(pathname: string | null): NavTab {
  if (pathname?.startsWith("/apresentacoes")) return "presentations";
  if (pathname?.startsWith("/biblioteca")) return "library";
  if (pathname?.startsWith("/repertorio")) return "repertoire";
  if (pathname?.startsWith("/recados")) return "notices";
  if (pathname?.startsWith("/importar")) return "import";
  if (pathname?.startsWith("/configuracoes")) return "settings";
  if (pathname?.startsWith("/lixeira")) return "trash";
  return "home";
}

export function TopNav({ active, role }: TopNavProps) {
  const pathname = usePathname();
  const [hookRole] = useUserRole();
  const { t } = useI18n();

  const currentActive = active ?? resolveActiveTab(pathname);
  const currentRole = role ?? hookRole;

  const navLinkClass = (isActive: boolean) =>
    `min-h-[40px] inline-flex items-center px-3.5 py-2 rounded-[8px] text-sm transition-colors whitespace-nowrap ${
      isActive
        ? "bg-[#EAF4EE] text-[#1F6B4A] font-semibold"
        : "text-[#4B5563] font-medium hover:text-[#111827] hover:bg-[#F6F7F6]"
    }`;

  return (
    <nav aria-label="Principal" className="hidden md:flex items-center gap-1 flex-1">
      <Link href="/" className={navLinkClass(currentActive === "home")}>
        {t.navV3.home}
      </Link>

      {currentRole === "conductor" ? (
        <>
          <Link
            href="/apresentacoes"
            className={navLinkClass(currentActive === "presentations")}
          >
            {t.navV3.presentations}
          </Link>
          <Link
            href="/biblioteca"
            className={navLinkClass(currentActive === "library" || currentActive === "import")}
          >
            {t.navV3.library}
          </Link>
        </>
      ) : (
        <Link
          href="/repertorio"
          className={navLinkClass(currentActive === "repertoire")}
        >
          {t.navV3.repertoire}
        </Link>
      )}

      <Link href="/recados" className={navLinkClass(currentActive === "notices")}>
        {t.navV3.notices}
      </Link>
    </nav>
  );
}
