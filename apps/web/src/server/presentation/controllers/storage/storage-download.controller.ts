import type { DownloadStorageFileUseCase } from "../../../application/use-cases/storage/download-storage-file.usecase";

export class StorageDownloadController {
  constructor(private readonly downloadFile: DownloadStorageFileUseCase) {}

  async handle(path?: string | null) {
    if (!path) {
      return {
        status: 400,
        body: { error: "Missing path query parameter" },
      };
    }

    try {
      const data = await this.downloadFile.execute(path);
      return { status: 200, data };
    } catch (error) {
      return {
        status: 500,
        body: { error: error instanceof Error ? error.message : "Download failed" },
      };
    }
  }
}
