import type {
  UploadStorageFileInput,
  UploadStorageFileResult,
} from "../../../domain/entities/storage-provider.entity";
import type { IStorageGateway } from "../../../domain/interfaces/storage-gateway.interface";

export class UploadStorageFileUseCase {
  constructor(private readonly gateway: IStorageGateway) {}

  async execute(input: UploadStorageFileInput): Promise<UploadStorageFileResult> {
    if (!this.gateway.isConfigured()) {
      throw new Error("Storage provider is not configured");
    }
    if (!input.path.trim()) {
      throw new Error("Storage path is required");
    }
    return this.gateway.upload(input);
  }
}
