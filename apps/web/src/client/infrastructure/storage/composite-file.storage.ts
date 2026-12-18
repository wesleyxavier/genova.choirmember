import type { IFileStorage } from "@/shared/domain/interfaces/ifile.storage";

export const STORAGE_PROVIDER_STORAGE_KEY = "choirmember.storage.provider";

export class CompositeFileStorage implements IFileStorage {
  private activeProviderId: string;

  constructor(
    private readonly storages: Record<string, IFileStorage>,
    private readonly defaultProviderId: string = "dropbox"
  ) {
    this.activeProviderId = defaultProviderId;
  }

  setProvider(providerId: string | null | undefined): void {
    if (!providerId || !this.storages[providerId]) {
      return;
    }
    this.activeProviderId = providerId;
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_PROVIDER_STORAGE_KEY, providerId);
    }
  }

  getProviderId(): string {
    if (typeof window !== "undefined") {
      const stored = window.localStorage.getItem(STORAGE_PROVIDER_STORAGE_KEY);
      if (stored && this.storages[stored]) {
        return stored;
      }
    }
    return this.storages[this.activeProviderId]
      ? this.activeProviderId
      : this.defaultProviderId;
  }

  private resolveStorage(): IFileStorage {
    const providerId = this.getProviderId();
    return this.storages[providerId] ?? this.storages[this.defaultProviderId];
  }

  async put(storageKey: string, blob: Blob): Promise<void> {
    return this.resolveStorage().put(storageKey, blob);
  }

  async get(storageKey: string): Promise<Blob | null> {
    return this.resolveStorage().get(storageKey);
  }

  async delete(storageKey: string): Promise<void> {
    return this.resolveStorage().delete(storageKey);
  }
}
