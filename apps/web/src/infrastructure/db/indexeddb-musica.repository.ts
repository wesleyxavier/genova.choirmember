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
      .filter((m) => m.coralId === coralId && (!apenasPublicadas || m.publicada))
      .sort((a, b) => a.titulo.localeCompare(b.titulo, "pt-BR"));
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
          atualizadaEm: agora,
        }
      : {
          id: `mus-${Date.now()}`,
          coralId: dto.coralId,
          apresentacaoId: dto.apresentacaoId,
          titulo: dto.titulo,
          observacao: dto.observacao ?? null,
          publicada: dto.publicada ?? true,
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

  async excluirPermanentemente(musicaId: string): Promise<string[]> {
    const musica = await this.obterPorId(musicaId);
    if (!musica) return [];
    const keys = musica.arquivos.map((a) => a.storageKey);
    await idbDelete(STORES.MUSICAS, musicaId);
    return keys;
  }
}
