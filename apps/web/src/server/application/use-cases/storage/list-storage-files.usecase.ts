import type { StorageFileEntry } from "../../../domain/entities/storage-provider.entity";
import type { IStorageGateway } from "../../../domain/interfaces/storage-gateway.interface";

export class ListStorageFilesUseCase {
  constructor(private readonly gateway: IStorageGateway) {}

  async execute(path: string): Promise<StorageFileEntry[]> {
    if (!this.gateway.isConfigured()) {
      throw new Error("Storage provider is not configured");
    }
    return this.gateway.list(path);
  }
}
