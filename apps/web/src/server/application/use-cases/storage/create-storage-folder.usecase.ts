import type { IStorageGateway } from "../../../domain/interfaces/storage-gateway.interface";

export class CreateStorageFolderUseCase {
  constructor(private readonly gateway: IStorageGateway) {}

  async execute(path: string): Promise<{ path: string }> {
    if (!this.gateway.isConfigured()) {
      throw new Error("Storage provider is not configured");
    }
    const clean = path.replace(/^\/+|\/+$/g, "").trim();
    if (!clean) {
      throw new Error("Folder path is required");
    }
    if (!this.gateway.createFolder) {
      throw new Error(`Folder creation is not supported by ${this.gateway.providerName}`);
    }
    return this.gateway.createFolder(clean);
  }
}
