import type { IStorageGateway } from "../../../domain/interfaces/storage-gateway.interface";

export class DownloadStorageFileUseCase {
  constructor(private readonly gateway: IStorageGateway) {}

  async execute(path: string): Promise<Uint8Array> {
    if (!this.gateway.isConfigured()) {
      throw new Error("Storage provider is not configured");
    }
    if (!path.trim()) {
      throw new Error("Storage path is required");
    }
    return this.gateway.download(path);
  }
}
