import type { ListStorageProvidersUseCase } from "../../../application/use-cases/storage/list-storage-providers.usecase";

export class StorageProvidersController {
  constructor(private readonly listProviders: ListStorageProvidersUseCase) {}

  handle() {
    const providers = this.listProviders.execute();
    return {
      status: 200,
      body: { providers },
    };
  }
}
