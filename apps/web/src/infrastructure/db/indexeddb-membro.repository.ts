import type { MembroCoral, PapelMembro } from "@/domain/entities/membro";
import { ValidacaoError } from "@/domain/errors/domain.error";
import type { ConvidarMembroDto, IMembroRepository } from "@/domain/interfaces/imembro-repository";
import { podeAlterarOuRemoverMembro } from "@/domain/services/regente.service";
import { idbDelete, idbGet, idbGetAll, idbPut, STORES } from "./indexeddb-client";
import { ensureIndexedDbSeeded } from "./indexeddb-seed";

function extrairNomePadrao(email: string): string {
  const local = email.split("@")[0] ?? "Convidado";
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((parte) => parte.charAt(0).toUpperCase() + parte.slice(1))
    .join(" ");
}

export class IndexedDbMembroRepository implements IMembroRepository {
  async listarPorCoral(coralId: string): Promise<MembroCoral[]> {
    await ensureIndexedDbSeeded();
    const all = await idbGetAll<MembroCoral>(STORES.MEMBROS);
    return all
      .filter((m) => m.coralId === coralId)
      .sort((a, b) => {
        if (a.papel !== b.papel) return a.papel === "regente" ? -1 : 1;
        return a.nome.localeCompare(b.nome, "pt-BR");
      });
  }

  async convidar(dto: ConvidarMembroDto): Promise<MembroCoral> {
    await ensureIndexedDbSeeded();
    const emailNorm = dto.email.trim().toLowerCase();
    const existentes = await this.listarPorCoral(dto.coralId);
    if (existentes.some((m) => m.email.toLowerCase() === emailNorm)) {
      throw new ValidacaoError(`E-mail já cadastrado no coral: ${emailNorm}`);
    }

    const novo: MembroCoral = {
      id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      coralId: dto.coralId,
      nome: dto.nome?.trim() || extrairNomePadrao(emailNorm),
      email: emailNorm,
      papel: dto.papel,
      naipe: dto.naipe ?? null,
      status: "convidado",
      convidadoEm: new Date().toISOString(),
    };

    await idbPut(STORES.MEMBROS, novo);
    return novo;
  }

  async alterarPapel(membroId: string, papel: PapelMembro): Promise<MembroCoral> {
    await ensureIndexedDbSeeded();
    const alvo = await idbGet<MembroCoral>(STORES.MEMBROS, membroId);
    if (!alvo) {
      throw new ValidacaoError("Membro não encontrado.");
    }
    if (alvo.papel === papel) return alvo;

    if (alvo.papel === "regente" && papel === "coralista") {
      const membros = await this.listarPorCoral(alvo.coralId);
      if (!podeAlterarOuRemoverMembro(membros, membroId)) {
        throw new ValidacaoError("O último regente do coral não pode virar coralista.");
      }
    }

    const atualizado: MembroCoral = { ...alvo, papel };
    await idbPut(STORES.MEMBROS, atualizado);
    return atualizado;
  }

  async remover(membroId: string): Promise<void> {
    await ensureIndexedDbSeeded();
    const alvo = await idbGet<MembroCoral>(STORES.MEMBROS, membroId);
    if (!alvo) return;

    const membros = await this.listarPorCoral(alvo.coralId);
    if (!podeAlterarOuRemoverMembro(membros, membroId)) {
      throw new ValidacaoError("O último regente do coral não pode ser removido.");
    }

    await idbDelete(STORES.MEMBROS, membroId);
  }
}
