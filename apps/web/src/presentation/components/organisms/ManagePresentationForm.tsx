"use client";

import React from "react";
import { Check } from "lucide-react";
import { useI18n } from "@/i18n/use-i18n";
import { StorageProviderSelector } from "../molecules/StorageProviderSelector";

type StorageSelectorProps = Parameters<typeof StorageProviderSelector>[0];

export interface ManagePresentationFormProps {
  name: string;
  onNameChange: (value: string) => void;
  presentationFolder?: string;
  onPresentationFolderChange?: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  canCreatePresentation: boolean;
  providers: StorageSelectorProps["providers"];
  selectedProviderId: StorageSelectorProps["selectedProviderId"];
  showSelector: StorageSelectorProps["showSelector"];
  onSelectProvider: StorageSelectorProps["onSelect"];
}

export function ManagePresentationForm({
  name,
  onNameChange,
  presentationFolder = "",
  onPresentationFolderChange,
  onSubmit,
  canCreatePresentation,
  providers,
  selectedProviderId,
  showSelector,
  onSelectProvider,
}: ManagePresentationFormProps) {
  const { t } = useI18n();

  return (
    <div className="rounded-2xl border border-[#EADDCB] bg-[#FCF8F2] p-4 space-y-3">
      <h3 className="font-serif-hero text-base font-bold text-[#2B2118]">
        {t.manage.newPresentation}
      </h3>
      <form onSubmit={onSubmit} className="space-y-3">
        <div>
          <label
            htmlFor="presentation-name-input"
            className="block text-xs font-bold text-[#2B2118] mb-1"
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
            className="w-full rounded-xl border border-[#EADDCB] bg-white px-3 py-2 text-sm text-[#2B2118]"
          />
        </div>

        <div>
          <label
            htmlFor="presentation-folder-input"
            className="block text-xs font-bold text-[#2B2118] mb-1"
          >
            {t.manage.presentationFolder}
          </label>
          <input
            id="presentation-folder-input"
            type="text"
            value={presentationFolder}
            onChange={(e) => onPresentationFolderChange?.(e.target.value)}
            className="w-full rounded-xl border border-[#EADDCB] bg-white px-3 py-2 text-sm text-[#2B2118]"
          />
        </div>

        <StorageProviderSelector
          providers={providers}
          selectedProviderId={selectedProviderId}
          showSelector={showSelector}
          onSelect={onSelectProvider}
        />

        <button
          type="submit"
          disabled={!canCreatePresentation}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#1F5236] px-4 py-2 text-xs font-bold text-white hover:bg-[#173F29] disabled:opacity-50"
        >
          <Check className="w-3.5 h-3.5" />
          {t.common.save}
        </button>
      </form>
    </div>
  );
}
