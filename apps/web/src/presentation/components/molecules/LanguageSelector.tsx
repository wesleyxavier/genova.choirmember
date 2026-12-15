"use client";

import type { Locale } from "@/i18n/types";
import { useI18n } from "@/i18n/use-i18n";

const OPTIONS: { locale: Locale; label: string }[] = [
  { locale: "pt-BR", label: "PT" },
  { locale: "en-US", label: "EN" },
  { locale: "es-ES", label: "ES" },
];

export function LanguageSelector() {
  const { locale, setLocale } = useI18n();

  return (
    <div
      className="inline-flex items-center rounded-full bg-white/15 p-0.5"
      role="group"
      aria-label="Language selector"
    >
      {OPTIONS.map((opt) => {
        const active = locale === opt.locale;
        return (
          <button
            key={opt.locale}
            type="button"
            onClick={() => setLocale(opt.locale)}
            data-testid={`lang-${opt.label.toLowerCase()}`}
            aria-pressed={active}
            className={`rounded-full px-2.5 py-1 text-xs font-bold transition-colors ${
              active
                ? "bg-[#173F29] text-white"
                : "text-white/80 hover:text-white"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
