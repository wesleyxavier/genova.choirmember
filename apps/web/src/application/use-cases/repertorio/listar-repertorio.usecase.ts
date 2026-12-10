import type { Apresentacao, Coral, Musica } from "@/domain/entities/coral";
import type { IApresentacaoRepository } from "@/domain/interfaces/iapresentacao-repository";
import type { ICoralRepository } from "@/domain/interfaces/icoral-repository";
import type { IMusicaRepository } from "@/domain/interfaces/imusica-repository";
import { normalizarTextoBusca } from "@/domain/services/musica.service";

export interface DadosRepertorioDto {
  coral: Coral;
  apresentacoes: Apresentacao[];
  musicas: Musica[];
}

export class ListarRepertorioUseCase {
  constructor(
    private readonly coralRepo: ICoralRepository,
    private readonly apresentacaoRepo: IApresentacaoRepository,
    private readonly musicaRepo: IMusicaRepository
  ) {}

  async execute(coralSlug: string, apenasPublicadas = true): Promise<DadosRepertorioDto> {
    const coral = await this.coralRepo.obterPorSlug(coralSlug);
    if (!coral) {
      throw new Error(`Coral não encontrado: ${coralSlug}`);
    }
    const [apresentacoes, musicas] = await Promise.all([
      this.apresentacaoRepo.listarPorCoral(coral.id),
      this.musicaRepo.listarPorCoral(coral.id, apenasPublicadas),
    ]);
    return { coral, apresentacoes, musicas };
  }

  filtrarPorTitulo(musicas: Musica[], termo: string): Musica[] {
    const q = normalizarTextoBusca(termo);
    if (!q) return musicas;
    return musicas.filter((m) => normalizarTextoBusca(m.titulo).includes(q));
  }
}
