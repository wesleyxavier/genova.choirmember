import type { SalvarApresentacaoDto } from "@/domain/dtos/gerenciar.dto";
import type { Apresentacao } from "@/domain/entities/coral";
import type { IApresentacaoRepository } from "@/domain/interfaces/iapresentacao-repository";
import { idbGetAll, idbPut, STORES } from "./indexeddb-client";
import { ensureIndexedDbSeeded } from "./indexeddb-seed";

export class IndexedDbApresentacaoRepository implements IApresentacaoRepository {
  async listarPorCoral(coralId: string): Promise<Apresentacao[]> {
    await ensureIndexedDbSeeded();
    const all = await idbGetAll<Apresentacao>(STORES.APRESENTACOES);
    return all.filter((a) => a.coralId === coralId).sort((a, b) => a.ordem - b.ordem);
  }

  async salvar(dto: SalvarApresentacaoDto): Promise<Apresentacao> {
    await ensureIndexedDbSeeded();
    const existing = await this.listarPorCoral(dto.coralId);
    const id = dto.id ?? `apres-${Date.now()}`;
    const current = existing.find((a) => a.id === id);

    const item: Apresentacao = {
      id,
      coralId: dto.coralId,
      nome: dto.nome,
      status: dto.status,
      ordem: dto.ordem ?? current?.ordem ?? existing.length + 1,
      driveUrl: dto.driveUrl ?? null,
    };

    await idbPut(STORES.APRESENTACOES, item);
    return item;
  }
}
