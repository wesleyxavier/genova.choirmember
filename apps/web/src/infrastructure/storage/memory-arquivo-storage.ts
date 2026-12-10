import type { IArquivoStorage } from "@/domain/interfaces/iarquivo-storage";

export class MemoryArquivoStorage implements IArquivoStorage {
  private readonly store = new Map<string, Blob>();

  async save(key: string, blob: Blob): Promise<void> {
    this.store.set(key, blob);
  }

  async read(key: string): Promise<Blob | null> {
    return this.store.get(key) ?? null;
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }
}
