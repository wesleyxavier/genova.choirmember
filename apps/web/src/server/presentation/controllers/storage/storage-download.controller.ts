import type { DownloadStorageFileUseCase } from "../../../application/use-cases/storage/download-storage-file.usecase";
import type { StorageProviderId } from "../../../domain/entities/storage-provider.entity";

export class StorageDownloadController {
  constructor(
    private readonly downloadFileByProvider: Record<StorageProviderId, DownloadStorageFileUseCase>
  ) {}

  async handle(path?: string | null, providerId: StorageProviderId = "dropbox") {
    if (!path) {
      return {
        status: 400,
        body: { error: "Missing path query parameter" },
      };
    }

    const downloadFile = this.downloadFileByProvider[providerId];
    if (!downloadFile) {
      return {
        status: 400,
        body: { error: `Unsupported storage provider: ${providerId}` },
      };
    }

    try {
      const data = await downloadFile.execute(path);
      return { status: 200, data };
    } catch (error) {
      return {
        status: 500,
        body: { error: error instanceof Error ? error.message : "Download failed" },
      };
    }
  }
}
