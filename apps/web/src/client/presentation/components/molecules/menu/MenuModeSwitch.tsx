"use client";

import type { UserRole } from "@/shared/domain/constants/choir.constants";
import { useI18n } from "@/client/i18n/use-i18n";

interface MenuModeSwitchProps {
  role: UserRole;
  onSelect: (role: UserRole) => void;
}

export function MenuModeSwitch({ role, onSelect }: MenuModeSwitchProps) {
  const { t } = useI18n();
  const options: { value: UserRole; title: string; hint: string }[] = [
    { value: "chorister", title: t.navV3.choristerOption, hint: t.navV3.choristerOptionHint },
    { value: "conductor", title: t.navV3.conductorOption, hint: t.navV3.conductorOptionHint },
  ];

  return (
    <div role="group" aria-labelledby="menu-mode-label">
      <p
        id="menu-mode-label"
        className="px-3 pb-1 pt-2.5 text-[11px] font-bold uppercase leading-[14px] tracking-[0.06em] text-[#5F6672]"
      >
        {t.navV3.modeSection}
      </p>
      {options.map((option) => {
        const selected = option.value === role;
        return (
          <button
            key={option.value}
            type="button"
            role="menuitemradio"
            aria-checked={selected}
            data-testid={!selected ? "role-toggle" : undefined}
            onClick={() => onSelect(option.value)}
            className={`flex min-h-[52px] w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left transition-colors ${
              selected ? "bg-[#F1F6F3]" : "hover:bg-[#F6F7F6]"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-5 w-5 shrink-0 rounded-full bg-white ${
                selected ? "border-[6px] border-[#2F7D5B]" : "border-2 border-[#D1D5DB]"
              }`}
            />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold leading-[17px] text-[#111827]">
                {option.title}
              </span>
              <span className="block text-xs leading-[15px] text-[#5F6672]">{option.hint}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
