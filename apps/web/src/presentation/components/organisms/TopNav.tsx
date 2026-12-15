"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useUserRole } from "@/application/hooks/use-user-role";
import { useI18n } from "@/i18n/use-i18n";
import { Button } from "../atoms/Button";
import { LanguageSelector } from "../molecules/LanguageSelector";

export function TopNav() {
  const pathname = usePathname();
  const [role, toggleRole] = useUserRole();
  const { t } = useI18n();

  const navItems = [
    { href: "/", label: t.nav.home },
    { href: "/repertorio", label: t.nav.repertoire },
    ...(role === "conductor" ? [{ href: "/gerenciar", label: t.nav.manage }] : []),
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-4">
          <Link href="/" className="text-base font-extrabold tracking-tight text-indigo-700">
            {t.common.appName}
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
            {navItems.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-xl px-3 py-1.5 text-sm font-semibold transition-colors ${
                    active
                      ? "bg-indigo-50 text-indigo-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <LanguageSelector />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={toggleRole}
            title={t.common.switchRole}
            data-testid="role-toggle"
          >
            {role === "conductor" ? t.common.conductor : t.common.chorister}
          </Button>
        </div>
      </div>
    </header>
  );
}
