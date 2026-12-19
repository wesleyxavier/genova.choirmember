import Link from "@/presentation/components/atoms/AppLink";
import type { NavItem } from "../../atoms/menu/menu-nav-items";

export function MobileNavTabs({ items, label }: { items: NavItem[]; label: string }) {
  return (
    <nav aria-label={label} className="mt-1 flex gap-1 md:hidden">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={`flex h-11 flex-1 items-center justify-center whitespace-nowrap border-b-[3px] text-sm leading-[17px] transition-colors ${
            item.active
              ? "border-[#2F7D5B] font-semibold text-[#1F6B4A]"
              : "border-transparent font-medium text-[#4B5563] hover:text-[#111827]"
          }`}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
