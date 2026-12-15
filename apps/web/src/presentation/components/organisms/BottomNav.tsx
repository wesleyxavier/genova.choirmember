"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useUserRole } from "@/application/hooks/use-user-role";
import { useI18n } from "@/i18n/use-i18n";

export function BottomNav() {
  const pathname = usePathname();
  const [role] = useUserRole();
  const { t } = useI18n();

  const items = [
    { href: "/", label: t.nav.home },
    { href: "/repertorio", label: t.nav.repertoire },
    ...(role === "conductor" ? [{ href: "/gerenciar", label: t.nav.manage }] : []),
  ];

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden"
      aria-label="Mobile navigation"
    >
      <div className="mx-auto flex max-w-md items-center justify-around py-2">
        {items.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-xl px-4 py-1.5 text-xs font-bold transition-colors ${
                active ? "bg-indigo-50 text-indigo-700" : "text-slate-600"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
