import type { StorageProvider } from "../../../domain/entities/storage-provider.entity";
import type { IStorageGateway } from "../../../domain/interfaces/storage-gateway.interface";

export class ListStorageProvidersUseCase {
  constructor(private readonly gateways: IStorageGateway[]) {}

  execute(): StorageProvider[] {
    return this.gateways
      .filter((gateway) => gateway.isConfigured())
      .map((gateway) => ({
        id: gateway.providerId,
        name: gateway.providerName,
        configured: true,
      }));
  }
}
