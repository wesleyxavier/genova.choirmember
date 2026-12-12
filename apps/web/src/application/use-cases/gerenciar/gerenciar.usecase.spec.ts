import { describe, expect, it } from "vitest";
import type { SalvarMusicaDto } from "@/domain/dtos/gerenciar.dto";
import type { ArquivoMusica } from "@/domain/entities/arquivo-musica";
import type { Musica } from "@/domain/entities/coral";
import type { IMusicaRepository } from "@/domain/interfaces/imusica-repository";
import { MemoryArquivoStorage } from "@/infrastructure/storage/memory-arquivo-storage";
import { ExcluirMusicaPermanenteUseCase } from "./excluir-musica-permanente.usecase";
import { SalvarMusicaUseCase } from "./salvar-musica.usecase";
import { UploadArquivoUseCase } from "./upload-arquivo.usecase";

class InMemoryMusicaRepo implements IMusicaRepository {
  items: Musica[] = [];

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
    const agora = new Date().toISOString();
    const m: Musica = {
      id: dto.id ?? `m-${this.items.length + 1}`,
      coralId: dto.coralId,
      apresentacaoId: dto.apresentacaoId,
      titulo: dto.titulo,
      observacao: dto.observacao ?? null,
      publicada: dto.publicada ?? true,
      atualizadaEm: agora,
      criadoEm: agora,
      arquivos: [],
    };
    this.items.push(m);
    return m;
  }

  async registrarArquivo(
    musicaId: string,
    arquivo: Omit<ArquivoMusica, "id" | "enviadoEm">
  ): Promise<ArquivoMusica> {
    const m = this.items.find((x) => x.id === musicaId);
    if (!m) throw new Error("Música não encontrada");
    const novo: ArquivoMusica = { ...arquivo, id: `a-${m.arquivos.length + 1}`, enviadoEm: new Date().toISOString() };
    m.arquivos.push(novo);
    return novo;
  }

  async moverParaLixeira(musicaId: string): Promise<void> {
    const m = this.items.find((x) => x.id === musicaId);
    if (m) m.excluidaEm = new Date().toISOString();
  }

  async restaurarDaLixeira(musicaId: string): Promise<void> {
    const m = this.items.find((x) => x.id === musicaId);
    if (m) m.excluidaEm = null;
  }

  async excluirPermanentemente(musicaId: string): Promise<string[]> {
    const m = this.items.find((x) => x.id === musicaId);
    if (!m) return [];
    const keys = m.arquivos.map((a) => a.storageKey);
    this.items = this.items.filter((x) => x.id !== musicaId);
    return keys;
  }
}

describe("gerenciar use-cases (DIP)", () => {
  it("salva música, faz upload no storage e exclui permanentemente sem Lixeira", async () => {
    const repo = new InMemoryMusicaRepo();
    const storage = new MemoryArquivoStorage();
    const salvar = new SalvarMusicaUseCase(repo);
    const upload = new UploadArquivoUseCase(repo, storage);
    const excluir = new ExcluirMusicaPermanenteUseCase(repo, storage);

    const musica = await salvar.execute({
      coralId: "c1",
      apresentacaoId: "a1",
      titulo: "Santo, Santo, Santo",
    });
    const arq = await upload.execute({
      musicaId: musica.id,
      tipo: "audio",
      rotulo: "Completa",
      file: new Blob(["audio-bytes"], { type: "audio/mpeg" }),
      nomeArquivo: "completa.mp3",
    });

    expect(await storage.read(arq.storageKey)).not.toBeNull();
    await excluir.execute(musica.id);

    expect(await repo.obterPorId(musica.id)).toBeNull();
    expect(await storage.read(arq.storageKey)).toBeNull();
  });

  it("move música para lixeira, oculta do repertório, restaura e exclui definitivamente", async () => {
    const repo = new InMemoryMusicaRepo();
    const storage = new MemoryArquivoStorage();
    const salvar = new SalvarMusicaUseCase(repo);
    const excluir = new ExcluirMusicaPermanenteUseCase(repo, storage);

    const musica = await salvar.execute({
      coralId: "c1",
      apresentacaoId: "a1",
      titulo: "Castelo Forte",
    });

    await repo.moverParaLixeira(musica.id);
    expect(await repo.listarPorCoral("c1")).toHaveLength(0);
    expect(await repo.listarLixeira("c1")).toHaveLength(1);

    await repo.restaurarDaLixeira(musica.id);
    expect(await repo.listarPorCoral("c1")).toHaveLength(1);
    expect(await repo.listarLixeira("c1")).toHaveLength(0);

    await repo.moverParaLixeira(musica.id);
    await excluir.execute(musica.id);
    expect(await repo.listarLixeira("c1")).toHaveLength(0);
    expect(await repo.obterPorId(musica.id)).toBeNull();
  });
});
