import type { Coral } from "@/domain/entities/coral";
import type { ICoralRepository } from "@/domain/interfaces/icoral-repository";
import { idbGetAll, idbPut, STORES } from "./indexeddb-client";
import { ensureIndexedDbSeeded } from "./indexeddb-seed";

export class IndexedDbCoralRepository implements ICoralRepository {
  async obterPorSlug(slug: string): Promise<Coral | null> {
    await ensureIndexedDbSeeded();
    const all = await idbGetAll<Coral>(STORES.CORAIS);
    return all.find((c) => c.slug === slug) ?? all[0] ?? null;
  }

  async atualizarRecado(coralId: string, recado: string | null): Promise<void> {
    await ensureIndexedDbSeeded();
    const all = await idbGetAll<Coral>(STORES.CORAIS);
    const found = all.find((c) => c.id === coralId);
    if (!found) return;
    await idbPut(STORES.CORAIS, { ...found, recadoRegente: recado });
  }
}
