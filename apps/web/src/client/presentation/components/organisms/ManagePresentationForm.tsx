"use client";

import React from "react";
import { Check } from "lucide-react";
import { useI18n } from "@/client/i18n/use-i18n";

export interface ManagePresentationFormProps {
  name: string;
  onNameChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function ManagePresentationForm({
  name,
  onNameChange,
  onSubmit,
}: ManagePresentationFormProps) {
  const { t } = useI18n();

  return (
    <div className="rounded-2xl border border-[#E5E7E6] bg-[#F6F7F6] p-4 space-y-3">
      <h3 className="font-serif-hero text-base font-bold text-[#111827]">
        {t.manage.newPresentation}
      </h3>
      <form onSubmit={onSubmit} className="space-y-3">
        <div>
          <label
            htmlFor="presentation-name-input"
            className="block text-xs font-bold text-[#111827] mb-1"
          >
            {t.manage.presentationName}
          </label>
          <input
            id="presentation-name-input"
            type="text"
            required
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder={t.manage.presentationPlaceholder}
            className="w-full rounded-xl border border-[#E5E7E6] bg-white px-3 py-2 text-sm text-[#111827]"
          />
        </div>

        <button
          type="submit"
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#1F6B4A] px-4 py-2 text-xs font-bold text-white hover:bg-[#14502F] disabled:opacity-50"
        >
          <Check className="w-3.5 h-3.5" />
          {t.common.save}
        </button>
      </form>
    </div>
  );
}
