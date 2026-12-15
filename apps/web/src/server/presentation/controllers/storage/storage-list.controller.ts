import type { ListStorageFilesUseCase } from "../../../application/use-cases/storage/list-storage-files.usecase";
import type { StorageProviderId } from "../../../domain/entities/storage-provider.entity";

export class StorageListController {
  constructor(
    private readonly listFilesByProvider: Record<StorageProviderId, ListStorageFilesUseCase>
  ) {}

  async handle(path: string, providerId: StorageProviderId = "dropbox") {
    const listFiles = this.listFilesByProvider[providerId];
    if (!listFiles) {
      return {
        status: 400,
        body: { error: `Unsupported storage provider: ${providerId}` },
      };
    }

    try {
      const entries = await listFiles.execute(path);
      return { status: 200, body: { entries } };
    } catch (error) {
      return {
        status: 500,
        body: { error: error instanceof Error ? error.message : "List failed" },
      };
    }
  }
}
