import type { Presentation } from "@/shared/domain/entities/choir";
import type { IPresentationRepository } from "@/shared/domain/interfaces/ipresentation.repository";
import { idbDelete, idbGet, idbGetAll, idbPut, STORES } from "./indexeddb-client";

export class IndexedDbPresentationRepository implements IPresentationRepository {
  async listByChoir(choirId: string): Promise<Presentation[]> {
    const all = await idbGetAll<Presentation>(STORES.APRESENTACOES);
    return all
      .filter((p) => p.choirId === choirId)
      .sort((a, b) => a.order - b.order);
  }

  async findById(id: string): Promise<Presentation | null> {
    return (await idbGet<Presentation>(STORES.APRESENTACOES, id)) ?? null;
  }

  async save(presentation: Presentation): Promise<void> {
    await idbPut(STORES.APRESENTACOES, presentation);
  }

  async delete(id: string): Promise<void> {
    await idbDelete(STORES.APRESENTACOES, id);
  }
}
