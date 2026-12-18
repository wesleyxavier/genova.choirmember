import type { UserRole } from "@/shared/domain/constants/choir.constants";
import type { Translations } from "@/client/i18n/types";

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

export interface NavItem {
  href: string;
  label: string;
  active: boolean;
}

export function buildNavItems(
  role: UserRole,
  active: NavTab,
  labels: Translations["navV3"]
): NavItem[] {
  const home = { href: "/", label: labels.home, active: active === "home" };
  const notices = { href: "/recados", label: labels.notices, active: active === "notices" };

  if (role === "conductor") {
    return [
      home,
      { href: "/apresentacoes", label: labels.presentations, active: active === "presentations" },
      { href: "/biblioteca", label: labels.library, active: active === "library" || active === "import" },
      notices,
    ];
  }

  return [
    home,
    { href: "/repertorio", label: labels.repertoire, active: active === "repertoire" },
    notices,
  ];
}
