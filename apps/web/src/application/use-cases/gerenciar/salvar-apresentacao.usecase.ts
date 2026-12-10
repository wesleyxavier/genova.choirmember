import type { SalvarApresentacaoDto } from "@/domain/dtos/gerenciar.dto";
import type { Apresentacao } from "@/domain/entities/coral";
import { ValidacaoError } from "@/domain/errors/domain.error";
import type { IApresentacaoRepository } from "@/domain/interfaces/iapresentacao-repository";

export class SalvarApresentacaoUseCase {
  constructor(private readonly apresentacaoRepo: IApresentacaoRepository) {}

  async execute(dto: SalvarApresentacaoDto): Promise<Apresentacao> {
    const nome = dto.nome.trim();
    if (!nome) {
      throw new ValidacaoError("Informe o nome da apresentação.");
    }
    return this.apresentacaoRepo.salvar({
      ...dto,
      nome,
      driveUrl: dto.driveUrl?.trim() || null,
    });
  }
}
