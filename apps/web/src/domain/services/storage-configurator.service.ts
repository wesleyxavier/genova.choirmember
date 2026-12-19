export interface ClientStorageProvider {
  id: string;
  name: string;
  configured: boolean;
}

export interface StorageSelectionState {
  canCreatePresentation: boolean;
  selectedProviderId: string | null;
  showSelector: boolean;
}

export function resolveStorageSelection(
  providers: ClientStorageProvider[],
  currentSelection?: string | null
): StorageSelectionState {
  if (providers.length === 0) {
    return {
      canCreatePresentation: false,
      selectedProviderId: null,
      showSelector: false,
    };
  }

  if (providers.length === 1) {
    return {
      canCreatePresentation: true,
      selectedProviderId: providers[0].id,
      showSelector: false,
    };
  }

  const validCurrent =
    currentSelection && providers.some((provider) => provider.id === currentSelection)
      ? currentSelection
      : providers[0].id;

  return {
    canCreatePresentation: true,
    selectedProviderId: validCurrent,
    showSelector: true,
  };
}
