"use client";

import { useCallback, useEffect, useState } from "react";
import { fileStorage } from "@/di/container";
import {
  resolveStorageSelection,
  type ClientStorageProvider,
} from "@/domain/services/storage-configurator.service";
import { STORAGE_PROVIDER_STORAGE_KEY } from "@/infrastructure/storage/composite-file.storage";

export function setActiveStorageProvider(providerId: string | null | undefined) {
  fileStorage.setProvider(providerId);
}

export function useStorageProviders() {
  const [providers, setProviders] = useState<ClientStorageProvider[]>([]);
  const [allProviders, setAllProviders] = useState<ClientStorageProvider[]>([]);
  const [selectedProviderId, setSelectedProviderState] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const selectProvider = useCallback((providerId: string) => {
    setSelectedProviderState(providerId);
    setActiveStorageProvider(providerId);
  }, []);

  useEffect(() => {
    let active = true;
    const savedProvider =
      typeof window !== "undefined"
        ? window.localStorage.getItem(STORAGE_PROVIDER_STORAGE_KEY)
        : null;

    fetch("/api/storage/providers")
      .then((res) => (res.ok ? res.json() : { providers: [] }))
      .then((data: { providers?: ClientStorageProvider[] }) => {
        if (!active) return;
        const rawList = data.providers ?? [];
        const configuredList = rawList.filter((provider) => provider.configured !== false);
        setAllProviders(rawList);
        setProviders(configuredList);
        const resolved = resolveStorageSelection(configuredList, savedProvider);
        setSelectedProviderState(resolved.selectedProviderId);
        setActiveStorageProvider(resolved.selectedProviderId);
      })
      .catch(() => {
        if (!active) return;
        setAllProviders([]);
        setProviders([]);
        setSelectedProviderState(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const selection = resolveStorageSelection(providers, selectedProviderId);

  return {
    providers,
    allProviders,
    loading,
    canCreatePresentation: selection.canCreatePresentation,
    selectedProviderId: selection.selectedProviderId,
    showSelector: selection.showSelector,
    setSelectedProviderId: selectProvider,
  };
}
