import type { Choir } from "@/domain/entities/choir";
import type { IChoirRepository } from "@/domain/interfaces/ichoir.repository";
import { idbGetAll, idbPut, STORES } from "./indexeddb-client";
import { ensureIndexedDbSeed } from "./indexeddb-seed";

export class IndexedDbChoirRepository implements IChoirRepository {
  async findBySlug(slug: string): Promise<Choir | null> {
    await ensureIndexedDbSeed();
    const choirs = await idbGetAll<Choir>(STORES.CORAIS);
    return choirs.find((c) => c.slug === slug) ?? null;
  }

  async save(choir: Choir): Promise<void> {
    await ensureIndexedDbSeed();
    await idbPut(STORES.CORAIS, choir);
  }

  async updateConductorNote(choirId: string, note: string | null): Promise<void> {
    await ensureIndexedDbSeed();
    const choirs = await idbGetAll<Choir>(STORES.CORAIS);
    const existing = choirs.find((c) => c.id === choirId);
    if (!existing) return;
    await idbPut(STORES.CORAIS, { ...existing, conductorNote: note });
  }
}
