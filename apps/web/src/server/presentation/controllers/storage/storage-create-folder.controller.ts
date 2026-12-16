import type { CreateStorageFolderUseCase } from "../../../application/use-cases/storage/create-storage-folder.usecase";
import type { StorageProviderId } from "../../../domain/entities/storage-provider.entity";

export class StorageCreateFolderController {
  constructor(
    private readonly createFolderByProvider: Record<StorageProviderId, CreateStorageFolderUseCase>
  ) {}

  async handle(path?: string | null, providerId: StorageProviderId = "dropbox") {
    if (!path || !path.replace(/^\/+|\/+$/g, "").trim()) {
      return {
        status: 400,
        body: { error: "Folder path is required" },
      };
    }

    const createFolder = this.createFolderByProvider[providerId];
    if (!createFolder) {
      return {
        status: 400,
        body: { error: `Unsupported storage provider: ${providerId}` },
      };
    }

    try {
      const result = await createFolder.execute(path);
      return { status: 201, body: result };
    } catch (error) {
      return {
        status: 500,
        body: { error: error instanceof Error ? error.message : "Create folder failed" },
      };
    }
  }
}
