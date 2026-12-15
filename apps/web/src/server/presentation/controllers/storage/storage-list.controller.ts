import type { ListStorageFilesUseCase } from "../../../application/use-cases/storage/list-storage-files.usecase";

export class StorageListController {
  constructor(private readonly listFiles: ListStorageFilesUseCase) {}

  async handle(path: string) {
    try {
      const entries = await this.listFiles.execute(path);
      return { status: 200, body: { entries } };
    } catch (error) {
      return {
        status: 500,
        body: { error: error instanceof Error ? error.message : "List failed" },
      };
    }
  }
}
