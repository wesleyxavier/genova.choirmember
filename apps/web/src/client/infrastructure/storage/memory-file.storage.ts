import type { IFileStorage } from "@/shared/domain/interfaces/ifile.storage";

export class MemoryFileStorage implements IFileStorage {
  private readonly store = new Map<string, Blob>();

  async put(storageKey: string, blob: Blob): Promise<void> {
    this.store.set(storageKey, blob);
  }

  async get(storageKey: string): Promise<Blob | null> {
    return this.store.get(storageKey) ?? null;
  }

  async delete(storageKey: string): Promise<void> {
    this.store.delete(storageKey);
  }
}
