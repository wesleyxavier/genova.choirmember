import type { Presentation } from "@/domain/entities/choir";
import type { IPresentationRepository } from "@/domain/interfaces/ipresentation.repository";
import { idbDelete, idbGet, idbGetAll, idbPut, STORES } from "./indexeddb-client";
import { ensureIndexedDbSeed } from "./indexeddb-seed";

export class IndexedDbPresentationRepository implements IPresentationRepository {
  async listByChoir(choirId: string): Promise<Presentation[]> {
    await ensureIndexedDbSeed();
    const all = await idbGetAll<Presentation>(STORES.APRESENTACOES);
    return all
      .filter((p) => p.choirId === choirId)
      .sort((a, b) => a.order - b.order);
  }

  async findById(id: string): Promise<Presentation | null> {
    await ensureIndexedDbSeed();
    return (await idbGet<Presentation>(STORES.APRESENTACOES, id)) ?? null;
  }

  async save(presentation: Presentation): Promise<void> {
    await ensureIndexedDbSeed();
    await idbPut(STORES.APRESENTACOES, presentation);
  }

  async delete(id: string): Promise<void> {
    await ensureIndexedDbSeed();
    await idbDelete(STORES.APRESENTACOES, id);
  }
}
