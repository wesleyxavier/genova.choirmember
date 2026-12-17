"use client";

import React from "react";
import { Check, HardDrive } from "lucide-react";
import { useStorageFolders } from "@/application/hooks/use-storage-folders";
import type { ClientStorageProvider } from "@/domain/services/storage-configurator.service";
import { useI18n } from "@/i18n/use-i18n";
import { StorageFolderPicker } from "../molecules/StorageFolderPicker";

export interface ManagePresentationFormProps {
  name: string;
  onNameChange: (value: string) => void;
  presentationFolder?: string;
  onPresentationFolderChange?: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  canCreatePresentation: boolean;
  providers: ClientStorageProvider[];
  selectedProviderId: string | null;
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
}: ManagePresentationFormProps) {
  const { t } = useI18n();
  const { folders, loading: foldersLoading, refresh: refreshFolders } =
    useStorageFolders(selectedProviderId);
  const selectedProviderName =
    providers.find((provider) => provider.id === selectedProviderId)?.name ?? null;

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

        <StorageFolderPicker
          id="presentation-folder-input"
          label={t.manage.presentationFolder}
          value={presentationFolder}
          onChange={(value) => onPresentationFolderChange?.(value)}
          folders={folders}
          loading={foldersLoading}
          onRefresh={() => void refreshFolders()}
          providerId={selectedProviderId}
          providerName={selectedProviderName}
        />

        {selectedProviderName ? (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF4EE] px-3 py-1 text-[11px] font-bold text-[#1F6B4A]">
            <HardDrive className="w-3.5 h-3.5" />
            <span>
              {t.manage.activeGlobalProvider}: {selectedProviderName}
            </span>
          </div>
        ) : (
          <div
            role="alert"
            className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900"
          >
            {t.storage.noProviderWarning}
          </div>
        )}

        <button
          type="submit"
          disabled={!canCreatePresentation}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#1F6B4A] px-4 py-2 text-xs font-bold text-white hover:bg-[#14502F] disabled:opacity-50"
        >
          <Check className="w-3.5 h-3.5" />
          {t.common.save}
        </button>
      </form>
    </div>
  );
}
