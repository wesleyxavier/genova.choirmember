import { MAX_OBSERVACAO_LENGTH } from "@/domain/constants/choir.constants";
import type { SalvarMusicaDto } from "@/domain/dtos/gerenciar.dto";
import type { Musica } from "@/domain/entities/coral";
import { ValidacaoError } from "@/domain/errors/domain.error";
import type { IMusicaRepository } from "@/domain/interfaces/imusica-repository";

export class SalvarMusicaUseCase {
  constructor(private readonly musicaRepo: IMusicaRepository) {}

  async execute(dto: SalvarMusicaDto): Promise<Musica> {
    const titulo = dto.titulo.trim();
    if (!titulo) {
      throw new ValidacaoError("Informe o título da música.");
    }
    if (!dto.apresentacaoId) {
      throw new ValidacaoError("Selecione a apresentação.");
    }
    const obs = dto.observacao?.trim() || null;
    if (obs && obs.length > MAX_OBSERVACAO_LENGTH) {
      throw new ValidacaoError(`Observação deve ter no máximo ${MAX_OBSERVACAO_LENGTH} caracteres.`);
    }

    return this.musicaRepo.salvar({
      ...dto,
      titulo,
      observacao: obs,
      publicada: dto.publicada ?? true,
    });
  }
}
