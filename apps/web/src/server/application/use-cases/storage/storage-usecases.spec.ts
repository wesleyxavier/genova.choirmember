import { describe, expect, it } from "vitest";
import { CreateStorageFolderUseCase } from "./create-storage-folder.usecase";
import { DownloadStorageFileUseCase } from "./download-storage-file.usecase";
import { ListStorageFilesUseCase } from "./list-storage-files.usecase";
import { ListStorageProvidersUseCase } from "./list-storage-providers.usecase";
import { UploadStorageFileUseCase } from "./upload-storage-file.usecase";
import type { IStorageGateway } from "../../../domain/interfaces/storage-gateway.interface";

function createMockGateway(configured: boolean): IStorageGateway {
  return {
    providerId: "dropbox",
    providerName: "Dropbox",
    isConfigured: () => configured,
    upload: async (input) => ({ path: input.path, size: input.content.byteLength }),
    list: async () => [{ name: "score.pdf", path: "/score.pdf", size: 100, isFolder: false }],
    download: async () => new Uint8Array([1, 2, 3]),
    createFolder: async (path) => ({ path }),
  };
}

describe("Server Storage Use Cases", () => {
  it("lists only configured providers", () => {
    const useCase = new ListStorageProvidersUseCase([
      createMockGateway(false),
      createMockGateway(true),
    ]);
    expect(useCase.execute()).toEqual([
      { id: "dropbox", name: "Dropbox", configured: true },
    ]);
  });

  it("uploads, lists, and downloads when gateway is configured", async () => {
    const gateway = createMockGateway(true);
    const upload = new UploadStorageFileUseCase(gateway);
    const list = new ListStorageFilesUseCase(gateway);
    const download = new DownloadStorageFileUseCase(gateway);

    const uploaded = await upload.execute({ path: "/score.pdf", content: new Uint8Array([1, 2]) });
    expect(uploaded).toEqual({ path: "/score.pdf", size: 2 });

    const entries = await list.execute("/");
    expect(entries).toHaveLength(1);

    const bytes = await download.execute("/score.pdf");
    expect(Array.from(bytes)).toEqual([1, 2, 3]);

    const createFolder = new CreateStorageFolderUseCase(gateway);
    const created = await createFolder.execute("/Cantata/2026");
    expect(created).toEqual({ path: "Cantata/2026" });
  });
});
