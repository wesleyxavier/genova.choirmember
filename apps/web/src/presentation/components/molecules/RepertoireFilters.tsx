"use client";

import { Search, X } from "lucide-react";
import type { Presentation } from "@/domain/entities/choir";
import { useI18n } from "@/i18n/use-i18n";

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
        <Search className="w-4 h-4 text-[#6B5B4B] absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          aria-label={t.common.search}
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t.repertoire.searchPlaceholder}
          className="w-full rounded-full bg-white border border-[#EADDCB] pl-10 pr-10 py-2.5 text-sm text-[#2B2118] placeholder:text-[#6B5B4B] focus:outline-none focus:ring-2 focus:ring-[#1F5236]"
        />
        {search && (
          <button
            type="button"
            aria-label={t.common.cancel}
            onClick={() => onSearchChange("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B5B4B] p-1"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {presentations.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectPresentation("all")}
            className={`px-4 py-2 rounded-full text-xs md:text-sm font-bold transition-colors ${
              selectedPresentationId === "all"
                ? "bg-[#1F5236] text-white"
                : "bg-[#F1E6D6] text-[#2B2118] hover:bg-[#EADDCB]"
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
                className={`px-4 py-2 rounded-full text-xs md:text-sm font-bold transition-colors ${
                  isSelected
                    ? "bg-[#1F5236] text-white"
                    : "bg-[#F1E6D6] text-[#2B2118] hover:bg-[#EADDCB]"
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
