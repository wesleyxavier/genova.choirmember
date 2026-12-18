"use client";

import { Search, X } from "lucide-react";
import type { Presentation } from "@/shared/domain/entities/choir";
import { useI18n } from "@/client/i18n/use-i18n";

export interface RepertoireFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  presentations: Presentation[];
  selectedPresentationId: string;
  onSelectPresentation: (id: string) => void;
}

export function RepertoireFilters({
  search,
  onSearchChange,
  presentations,
  selectedPresentationId,
  onSelectPresentation,
}: RepertoireFiltersProps) {
  const { t } = useI18n();

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="w-4 h-4 text-[#4B5563] absolute left-4 top-1/2 -translate-y-1/2" aria-hidden="true" />
        <input
          type="search"
          aria-label={t.common.search}
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t.repertoire.searchPlaceholder}
          className="min-h-[44px] w-full rounded-full bg-white border border-[#E5E7E6] pl-10 pr-12 py-2.5 text-sm text-[#111827] placeholder:text-[#5F6672] focus:outline-none focus:ring-2 focus:ring-[#1F6B4A]"
        />
        {search && (
          <button
            type="button"
            aria-label={t.common.cancel}
            onClick={() => onSearchChange("")}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 text-[#4B5563]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {presentations.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectPresentation("all")}
            className={`min-h-[44px] px-4 py-2 rounded-full text-xs md:text-sm font-bold transition-colors ${
              selectedPresentationId === "all"
                ? "bg-[#1F6B4A] text-white"
                : "border border-[#E5E7E6] bg-white text-[#111827] hover:bg-[#EEF0EF]"
            }`}
          >
            {t.repertoire.allPresentations}
          </button>
          {presentations.map((pres) => {
            const isSelected = pres.id === selectedPresentationId;
            return (
              <button
                key={pres.id}
                type="button"
                onClick={() => onSelectPresentation(pres.id)}
                className={`min-h-[44px] px-4 py-2 rounded-full text-xs md:text-sm font-bold transition-colors ${
                  isSelected
                    ? "bg-[#1F6B4A] text-white"
                    : "border border-[#E5E7E6] bg-white text-[#111827] hover:bg-[#EEF0EF]"
                }`}
              >
                {pres.name}
                {pres.status === "past" ? ` (${t.manage.statusPast})` : ""}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
