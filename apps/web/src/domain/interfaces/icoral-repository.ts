import type { Coral } from "../entities/coral";

export interface ICoralRepository {
  obterPorSlug(slug: string): Promise<Coral | null>;
  atualizarRecado(coralId: string, recado: string | null): Promise<void>;
  atualizarCodigoAcesso(coralId: string, codigoAcesso: string): Promise<Coral>;
}
