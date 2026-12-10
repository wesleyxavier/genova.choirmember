import type { Apresentacao, Coral, Musica } from "@/domain/entities/coral";
import type { IApresentacaoRepository } from "@/domain/interfaces/iapresentacao-repository";
import type { ICoralRepository } from "@/domain/interfaces/icoral-repository";
import type { IMusicaRepository } from "@/domain/interfaces/imusica-repository";
import { listarPendenciasAtencao, type PendenciaMusica } from "@/domain/services/musica.service";

export interface DadosInicioDto {
  coral: Coral;
  apresentacoes: Apresentacao[];
  apresentacaoAtual: Apresentacao | null;
  musicasPublicadas: Musica[];
  todasMusicas: Musica[];
  pendencias: PendenciaMusica[];
}

export class CarregarInicioUseCase {
  constructor(
    private readonly coralRepo: ICoralRepository,
    private readonly apresentacaoRepo: IApresentacaoRepository,
    private readonly musicaRepo: IMusicaRepository
  ) {}

  async execute(coralSlug: string): Promise<DadosInicioDto> {
    const coral = await this.coralRepo.obterPorSlug(coralSlug);
    if (!coral) {
      throw new Error(`Coral não encontrado: ${coralSlug}`);
    }
    const [apresentacoes, todasMusicas] = await Promise.all([
      this.apresentacaoRepo.listarPorCoral(coral.id),
      this.musicaRepo.listarPorCoral(coral.id, false),
    ]);
    const apresentacaoAtual = apresentacoes.find((a) => a.status === "atual") ?? apresentacoes[0] ?? null;
    const musicasPublicadas = todasMusicas.filter((m) => m.publicada);
    const pendencias = listarPendenciasAtencao(todasMusicas);

    return {
      coral,
      apresentacoes,
      apresentacaoAtual,
      musicasPublicadas,
      todasMusicas,
      pendencias,
    };
  }
}
