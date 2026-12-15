import type { UploadStorageFileUseCase } from "../../../application/use-cases/storage/upload-storage-file.usecase";

export class DropboxUploadController {
  constructor(private readonly uploadFile: UploadStorageFileUseCase) {}

  async handle(input: { path?: string; content?: Uint8Array }) {
    if (!input.path || !input.content) {
      return {
        status: 400,
        body: { error: "Missing path or file content" },
      };
    }

    try {
      const result = await this.uploadFile.execute({
        path: input.path,
        content: input.content,
      });
      return { status: 200, body: result };
    } catch (error) {
      return {
        status: 500,
        body: { error: error instanceof Error ? error.message : "Upload failed" },
      };
    }
  }
}
