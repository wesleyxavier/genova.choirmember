"use client";

import { useEffect, useState } from "react";
import {
  resolveStorageSelection,
  type ClientStorageProvider,
} from "@/domain/services/storage-configurator.service";

export function useStorageProviders() {
  const [providers, setProviders] = useState<ClientStorageProvider[]>([]);
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/storage/providers")
      .then((res) => (res.ok ? res.json() : { providers: [] }))
      .then((data: { providers?: ClientStorageProvider[] }) => {
        if (!active) return;
        const list = data.providers ?? [];
        setProviders(list);
        const resolved = resolveStorageSelection(list, null);
        setSelectedProviderId(resolved.selectedProviderId);
      })
      .catch(() => {
        if (!active) return;
        setProviders([]);
        setSelectedProviderId(null);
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
    loading,
    canCreatePresentation: selection.canCreatePresentation,
    selectedProviderId: selection.selectedProviderId,
    showSelector: selection.showSelector,
    setSelectedProviderId,
  };
}
