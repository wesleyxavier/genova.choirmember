import type { SalvarApresentacaoDto } from "../dtos/gerenciar.dto";
import type { Apresentacao } from "../entities/coral";

export interface IApresentacaoRepository {
  listarPorCoral(coralId: string): Promise<Apresentacao[]>;
  salvar(dto: SalvarApresentacaoDto): Promise<Apresentacao>;
}
