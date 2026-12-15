"use client";

import type { ClientStorageProvider } from "@/domain/services/storage-configurator.service";
import { useI18n } from "@/i18n/use-i18n";

interface StorageProviderSelectorProps {
  providers: ClientStorageProvider[];
  selectedProviderId: string | null;
  showSelector: boolean;
  onSelect: (providerId: string) => void;
}

export function StorageProviderSelector({
  providers,
  selectedProviderId,
  showSelector,
  onSelect,
}: StorageProviderSelectorProps) {
  const { t } = useI18n();

  if (providers.length === 0) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
      >
        {t.storage.noProviderWarning}
      </div>
    );
  }

  if (!showSelector) {
    const onlyProvider = providers[0];
    return (
      <p className="text-xs text-slate-600">
        {t.storage.autoSelectedLabel}{" "}
        <span className="font-semibold text-slate-800">{onlyProvider.name}</span>
      </p>
    );
  }

  return (
    <label className="block text-sm font-medium text-slate-700">
      <span>{t.storage.selectorLabel}</span>
      <select
        value={selectedProviderId ?? ""}
        onChange={(e) => onSelect(e.target.value)}
        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
      >
        {providers.map((provider) => (
          <option key={provider.id} value={provider.id}>
            {provider.name}
          </option>
        ))}
      </select>
    </label>
  );
}
