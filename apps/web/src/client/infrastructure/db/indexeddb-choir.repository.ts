import type { Choir } from "@/shared/domain/entities/choir";
import type { IChoirRepository } from "@/shared/domain/interfaces/ichoir.repository";
import { idbGetAll, idbPut, STORES } from "./indexeddb-client";

export class IndexedDbChoirRepository implements IChoirRepository {
  async findBySlug(slug: string): Promise<Choir | null> {
    const choirs = await idbGetAll<Choir>(STORES.CORAIS);
    const existing = choirs.find((c) => c.slug === slug);
    if (existing) return existing;

    if (choirs.length === 0) {
      const defaultChoir: Choir = {
        id: "coral-ipb-jardim-alvorada",
        slug,
        name: "Coral Jardim Alvorada",
        church: "IPB do Jardim Alvorada",
        conductorNote: null,
      };
      await idbPut(STORES.CORAIS, defaultChoir);
      return defaultChoir;
    }

    return null;
  }

  async save(choir: Choir): Promise<void> {
    await idbPut(STORES.CORAIS, choir);
  }

  async updateConductorNote(choirId: string, note: string | null): Promise<void> {
    const choirs = await idbGetAll<Choir>(STORES.CORAIS);
    const existing = choirs.find((c) => c.id === choirId);
    if (!existing) return;
    await idbPut(STORES.CORAIS, { ...existing, conductorNote: note });
  }
}
