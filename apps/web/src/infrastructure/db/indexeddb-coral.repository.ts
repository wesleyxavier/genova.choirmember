import type { Coral } from "@/domain/entities/coral";
import { ValidacaoError } from "@/domain/errors/domain.error";
import type { ICoralRepository } from "@/domain/interfaces/icoral-repository";
import { normalizarCodigoCoral } from "@/domain/services/acesso.service";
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

  async atualizarCodigoAcesso(coralId: string, codigoAcesso: string): Promise<Coral> {
    await ensureIndexedDbSeeded();
    const normalizado = normalizarCodigoCoral(codigoAcesso);
    if (!normalizado) {
      throw new ValidacaoError("Informe um código válido para o coral.");
    }
    const all = await idbGetAll<Coral>(STORES.CORAIS);
    const found = all.find((c) => c.id === coralId);
    if (!found) {
      throw new ValidacaoError("Coral não encontrado.");
    }
    const atualizado: Coral = { ...found, codigoAcesso: normalizado };
    await idbPut(STORES.CORAIS, atualizado);
    return atualizado;
  }
}
