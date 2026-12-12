import type { SalvarMusicaDto } from "@/domain/dtos/gerenciar.dto";
import type { ArquivoMusica } from "@/domain/entities/arquivo-musica";
import type { Musica } from "@/domain/entities/coral";
import type { IMusicaRepository } from "@/domain/interfaces/imusica-repository";
import { idbDelete, idbGet, idbGetAll, idbPut, STORES } from "./indexeddb-client";
import { ensureIndexedDbSeeded } from "./indexeddb-seed";

export class IndexedDbMusicaRepository implements IMusicaRepository {
  async listarPorCoral(coralId: string, apenasPublicadas = false): Promise<Musica[]> {
    await ensureIndexedDbSeeded();
    const all = await idbGetAll<Musica>(STORES.MUSICAS);
    return all
      .filter((m) => m.coralId === coralId && !m.excluidaEm && (!apenasPublicadas || m.publicada))
      .sort((a, b) => a.titulo.localeCompare(b.titulo, "pt-BR"));
  }

  async listarLixeira(coralId: string): Promise<Musica[]> {
    await ensureIndexedDbSeeded();
    const all = await idbGetAll<Musica>(STORES.MUSICAS);
    return all
      .filter((m) => m.coralId === coralId && Boolean(m.excluidaEm))
      .sort((a, b) => (b.excluidaEm ?? "").localeCompare(a.excluidaEm ?? ""));
  }

  async obterPorId(musicaId: string): Promise<Musica | null> {
    await ensureIndexedDbSeeded();
    const item = await idbGet<Musica>(STORES.MUSICAS, musicaId);
    return item ?? null;
  }

  async salvar(dto: SalvarMusicaDto): Promise<Musica> {
    await ensureIndexedDbSeeded();
    const agora = new Date().toISOString();
    const existing = dto.id ? await this.obterPorId(dto.id) : null;

    const musica: Musica = existing
      ? {
          ...existing,
          apresentacaoId: dto.apresentacaoId,
          titulo: dto.titulo,
          observacao: dto.observacao ?? null,
          publicada: dto.publicada ?? existing.publicada,
          possuiTreino: dto.possuiTreino ?? existing.possuiTreino,
          atualizadaEm: agora,
        }
      : {
          id: `mus-${Date.now()}`,
          coralId: dto.coralId,
          apresentacaoId: dto.apresentacaoId,
          titulo: dto.titulo,
          observacao: dto.observacao ?? null,
          publicada: dto.publicada ?? true,
          possuiTreino: dto.possuiTreino ?? false,
          excluidaEm: null,
          atualizadaEm: agora,
          criadoEm: agora,
          arquivos: [],
        };

    await idbPut(STORES.MUSICAS, musica);
    return musica;
  }

  async registrarArquivo(
    musicaId: string,
    arquivo: Omit<ArquivoMusica, "id" | "enviadoEm">
  ): Promise<ArquivoMusica> {
    const musica = await this.obterPorId(musicaId);
    if (!musica) {
      throw new Error("Música não encontrada.");
    }

    const novo: ArquivoMusica = {
      ...arquivo,
      id: `arq-${Date.now()}`,
      enviadoEm: new Date().toISOString(),
    };

    const atualizados = musica.arquivos.map((a) =>
      a.rotulo === arquivo.rotulo ? { ...a, ativo: false } : a
    );
    atualizados.push(novo);

    await idbPut(STORES.MUSICAS, {
      ...musica,
      arquivos: atualizados,
      publicada: true,
      atualizadaEm: new Date().toISOString(),
    });
    return novo;
  }

  async atualizarPossuiTreino(musicaId: string, possuiTreino: boolean): Promise<void> {
    const musica = await this.obterPorId(musicaId);
    if (!musica) return;
    await idbPut(STORES.MUSICAS, {
      ...musica,
      possuiTreino,
      atualizadaEm: new Date().toISOString(),
    });
  }

  async moverParaLixeira(musicaId: string): Promise<void> {
    const musica = await this.obterPorId(musicaId);
    if (!musica) return;
    const agora = new Date().toISOString();
    await idbPut(STORES.MUSICAS, {
      ...musica,
      excluidaEm: agora,
      atualizadaEm: agora,
    });
  }

  async restaurarDaLixeira(musicaId: string): Promise<void> {
    const musica = await this.obterPorId(musicaId);
    if (!musica) return;
    await idbPut(STORES.MUSICAS, {
      ...musica,
      excluidaEm: null,
      atualizadaEm: new Date().toISOString(),
    });
  }

  async excluirPermanentemente(musicaId: string): Promise<string[]> {
    const musica = await this.obterPorId(musicaId);
    if (!musica) return [];
    const keys = musica.arquivos.map((a) => a.storageKey);
    await idbDelete(STORES.MUSICAS, musicaId);
    return keys;
  }
}
