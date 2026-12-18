"use client";

import type { Locale } from "@/client/i18n/types";
import { useI18n } from "@/client/i18n/use-i18n";

const LOCALE_OPTIONS: { locale: Locale; label: string; fullName: string }[] = [
  { locale: "pt-BR", label: "PT", fullName: "Português (Brasil)" },
  { locale: "en-US", label: "EN", fullName: "English" },
  { locale: "es-ES", label: "ES", fullName: "Español" },
];

export function MenuLanguageSwitch() {
  const { t, locale, setLocale } = useI18n();

  return (
    <div role="group" aria-labelledby="menu-language-label">
      <p
        id="menu-language-label"
        className="px-3 pb-1 pt-2.5 text-[11px] font-bold uppercase leading-[14px] tracking-[0.06em] text-[#5F6672]"
      >
        {t.navV3.language}
      </p>
      <div className="flex gap-1 px-3">
        {LOCALE_OPTIONS.map((option) => {
          const selected = option.locale === locale;
          return (
            <button
              key={option.locale}
              type="button"
              role="menuitemradio"
              aria-checked={selected}
              aria-label={option.fullName}
              data-testid={`lang-${option.label.toLowerCase()}`}
              onClick={() => setLocale(option.locale)}
              className="group flex h-11 flex-1 items-center"
            >
              <span
                className={`flex h-9 w-full items-center justify-center rounded-[10px] text-xs font-semibold transition-colors ${
                  selected
                    ? "bg-[#F1F6F3] text-[#1F6B4A] ring-1 ring-inset ring-[#2F7D5B]"
                    : "text-[#4B5563] ring-1 ring-inset ring-[#E5E7E6] group-hover:bg-[#F6F7F6]"
                }`}
              >
                {option.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
