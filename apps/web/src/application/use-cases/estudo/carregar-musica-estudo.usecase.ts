import type { ArquivoMusica } from "@/domain/entities/arquivo-musica";
import type { Apresentacao, Musica } from "@/domain/entities/coral";
import type { IApresentacaoRepository } from "@/domain/interfaces/iapresentacao-repository";
import type { IArquivoStorage } from "@/domain/interfaces/iarquivo-storage";
import type { IMusicaRepository } from "@/domain/interfaces/imusica-repository";

export interface DadosEstudoDto {
  musica: Musica;
  apresentacao: Apresentacao | null;
  observacao: string | null;
  arquivoPdfId: string | null;
  arquivoPdf: ArquivoMusica | null;
  pdfBlob: Blob | null;
  arquivosAudio: ArquivoMusica[];
  audioBlobs: Record<string, Blob>;
}

export class CarregarMusicaEstudoUseCase {
  constructor(
    private readonly musicaRepo: IMusicaRepository,
    private readonly apresentacaoRepo: IApresentacaoRepository,
    private readonly arquivoStorage: IArquivoStorage
  ) {}

  async execute(musicaId: string): Promise<DadosEstudoDto | null> {
    const musica = await this.musicaRepo.obterPorId(musicaId);
    if (!musica || !musica.publicada || musica.excluidaEm) {
      return null;
    }

    const apresentacoes = await this.apresentacaoRepo.listarPorCoral(musica.coralId);
    const apresentacao = apresentacoes.find((a) => a.id === musica.apresentacaoId) ?? null;

    const ativos = musica.arquivos.filter((a) => a.ativo);
    const arquivoPdf = ativos.find((a) => a.tipo === "pdf") ?? null;
    const arquivosAudio = ativos.filter((a) => a.tipo === "audio");

    const pdfBlob = arquivoPdf ? await this.arquivoStorage.read(arquivoPdf.storageKey) : null;

    const audioBlobs: Record<string, Blob> = {};
    await Promise.all(
      arquivosAudio.map(async (arq) => {
        const blob = await this.arquivoStorage.read(arq.storageKey);
        if (blob) {
          audioBlobs[arq.id] = blob;
        }
      })
    );

    return {
      musica,
      apresentacao,
      observacao: musica.observacao,
      arquivoPdfId: arquivoPdf?.id ?? null,
      arquivoPdf,
      pdfBlob,
      arquivosAudio,
      audioBlobs,
    };
  }
}
