import { describe, expect, it } from "vitest";
import type { SalvarApresentacaoDto, SalvarMusicaDto } from "@/domain/dtos/gerenciar.dto";
import type { ArquivoMusica } from "@/domain/entities/arquivo-musica";
import type { Apresentacao, Musica } from "@/domain/entities/coral";
import type { IApresentacaoRepository } from "@/domain/interfaces/iapresentacao-repository";
import type { IMusicaRepository } from "@/domain/interfaces/imusica-repository";
import { MemoryArquivoStorage } from "@/infrastructure/storage/memory-arquivo-storage";
import { CarregarMusicaEstudoUseCase } from "./carregar-musica-estudo.usecase";

class InMemoryMusicaRepo implements IMusicaRepository {
  constructor(public items: Musica[] = []) {}
  async listarPorCoral(coralId: string, apenasPublicadas = false): Promise<Musica[]> {
    return this.items.filter(
      (m) => m.coralId === coralId && !m.excluidaEm && (!apenasPublicadas || m.publicada)
    );
  }
  async listarLixeira(coralId: string): Promise<Musica[]> {
    return this.items.filter((m) => m.coralId === coralId && Boolean(m.excluidaEm));
  }
  async obterPorId(musicaId: string): Promise<Musica | null> {
    return this.items.find((m) => m.id === musicaId) ?? null;
  }
  async salvar(dto: SalvarMusicaDto): Promise<Musica> {
    throw new Error(`Not implemented: ${dto.titulo}`);
  }
  async registrarArquivo(): Promise<ArquivoMusica> {
    throw new Error("Not implemented");
  }
  async moverParaLixeira(): Promise<void> {}
  async restaurarDaLixeira(): Promise<void> {}
  async excluirPermanentemente(): Promise<string[]> {
    return [];
  }
}

class InMemoryApresentacaoRepo implements IApresentacaoRepository {
  constructor(public items: Apresentacao[] = []) {}
  async listarPorCoral(coralId: string): Promise<Apresentacao[]> {
    return this.items.filter((a) => a.coralId === coralId);
  }
  async salvar(dto: SalvarApresentacaoDto): Promise<Apresentacao> {
    throw new Error(`Not implemented: ${dto.nome}`);
  }
}

describe("CarregarMusicaEstudoUseCase", () => {
  it("carrega música publicada, apresentação, observação e blobs ativos de PDF e áudio", async () => {
    const storage = new MemoryArquivoStorage();
    const pdfBlob = new Blob(["%PDF-1.4"], { type: "application/pdf" });
    const audioBlob = new Blob(["audio-soprano"], { type: "audio/mpeg" });
    await storage.save("k-pdf", pdfBlob);
    await storage.save("k-soprano", audioBlob);

    const musica: Musica = {
      id: "m1",
      coralId: "c1",
      apresentacaoId: "ap1",
      titulo: "Aleluia",
      observacao: "Atenção na entrada do 2º verso",
      publicada: true,
      atualizadaEm: "2026-12-10T00:00:00.000Z",
      criadoEm: "2026-12-10T00:00:00.000Z",
      arquivos: [
        {
          id: "arq-pdf-old",
          musicaId: "m1",
          tipo: "pdf",
          rotulo: "PDF",
          nomeArquivo: "antigo.pdf",
          storageKey: "k-old",
          mimeType: "application/pdf",
          tamanhoBytes: 100,
          ativo: false,
          enviadoEm: "2026-12-09T00:00:00.000Z",
        },
        {
          id: "arq-pdf",
          musicaId: "m1",
          tipo: "pdf",
          rotulo: "PDF",
          nomeArquivo: "aleluia.pdf",
          storageKey: "k-pdf",
          mimeType: "application/pdf",
          tamanhoBytes: 200,
          ativo: true,
          enviadoEm: "2026-12-10T00:00:00.000Z",
        },
        {
          id: "arq-soprano",
          musicaId: "m1",
          tipo: "audio",
          rotulo: "Soprano",
          nomeArquivo: "soprano.mp3",
          storageKey: "k-soprano",
          mimeType: "audio/mpeg",
          tamanhoBytes: 300,
          ativo: true,
          enviadoEm: "2026-12-10T00:00:00.000Z",
        },
      ],
    };

    const apresentacao: Apresentacao = {
      id: "ap1",
      coralId: "c1",
      nome: "Ensaio Atual",
      status: "atual",
      ordem: 1,
      driveUrl: null,
    };

    const useCase = new CarregarMusicaEstudoUseCase(
      new InMemoryMusicaRepo([musica]),
      new InMemoryApresentacaoRepo([apresentacao]),
      storage
    );

    const resultado = await useCase.execute("m1");
    expect(resultado).not.toBeNull();
    expect(resultado?.musica.titulo).toBe("Aleluia");
    expect(resultado?.apresentacao?.nome).toBe("Ensaio Atual");
    expect(resultado?.observacao).toBe("Atenção na entrada do 2º verso");
    expect(resultado?.arquivoPdfId).toBe("arq-pdf");
    expect(resultado?.pdfBlob).toBe(pdfBlob);
    expect(resultado?.arquivosAudio).toHaveLength(1);
    expect(resultado?.arquivosAudio[0].id).toBe("arq-soprano");
    expect(resultado?.audioBlobs["arq-soprano"]).toBe(audioBlob);
  });

  it("retorna null quando música não existe ou não está publicada", async () => {
    const storage = new MemoryArquivoStorage();
    const rascunho: Musica = {
      id: "m-draft",
      coralId: "c1",
      apresentacaoId: "ap1",
      titulo: "Rascunho",
      observacao: null,
      publicada: false,
      atualizadaEm: "2026-12-10T00:00:00.000Z",
      criadoEm: "2026-12-10T00:00:00.000Z",
      arquivos: [],
    };
    const naLixeira: Musica = {
      ...rascunho,
      id: "m-trash",
      publicada: true,
      excluidaEm: "2026-12-11T00:00:00.000Z",
    };
    const useCase = new CarregarMusicaEstudoUseCase(
      new InMemoryMusicaRepo([rascunho, naLixeira]),
      new InMemoryApresentacaoRepo([]),
      storage
    );

    expect(await useCase.execute("inexistente")).toBeNull();
    expect(await useCase.execute("m-draft")).toBeNull();
    expect(await useCase.execute("m-trash")).toBeNull();
  });
});
