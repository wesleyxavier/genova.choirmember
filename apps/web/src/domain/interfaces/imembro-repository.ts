import type { Naipe } from "../constants/choir.constants";
import type { MembroCoral, PapelMembro } from "../entities/membro";

export interface ConvidarMembroDto {
  coralId: string;
  email: string;
  papel: PapelMembro;
  naipe?: Naipe | null;
  nome?: string;
}

export interface IMembroRepository {
  listarPorCoral(coralId: string): Promise<MembroCoral[]>;
  convidar(dto: ConvidarMembroDto): Promise<MembroCoral>;
  alterarPapel(membroId: string, papel: PapelMembro): Promise<MembroCoral>;
  remover(membroId: string): Promise<void>;
}
