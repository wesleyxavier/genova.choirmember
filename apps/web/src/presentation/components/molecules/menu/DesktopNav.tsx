import Link from "@/presentation/components/atoms/AppLink";
import type { NavItem } from "../../atoms/menu/menu-nav-items";

/** The link is the 44 px touch target; the pill inside is the 33 px item drawn in the design. */
export function DesktopNav({ items, label }: { items: NavItem[]; label: string }) {
  return (
    <nav aria-label={label} className="hidden items-center gap-1 md:flex">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className="group flex h-11 items-center rounded-[8px]"
        >
          <span
            data-nav-pill
            className={`whitespace-nowrap rounded-[8px] px-2.5 py-2 text-sm leading-[17px] transition-colors lg:px-3.5 ${
              item.active
                ? "bg-[#EAF4EE] font-semibold text-[#1F6B4A]"
                : "font-medium text-[#4B5563] group-hover:bg-[#F6F7F6] group-hover:text-[#111827]"
            }`}
          >
            {item.label}
          </span>
        </Link>
      ))}
    </nav>
  );
}
