import type { IArquivoStorage } from "@/domain/interfaces/iarquivo-storage";
import type { IMusicaRepository } from "@/domain/interfaces/imusica-repository";

export class ExcluirMusicaPermanenteUseCase {
  constructor(
    private readonly musicaRepo: IMusicaRepository,
    private readonly storage: IArquivoStorage
  ) {}

  async execute(musicaId: string): Promise<void> {
    const storageKeys = await this.musicaRepo.excluirPermanentemente(musicaId);
    await Promise.all(storageKeys.map((key) => this.storage.delete(key)));
  }
}
