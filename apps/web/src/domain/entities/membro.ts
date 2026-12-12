import type { Naipe } from "../constants/choir.constants";

export type PapelMembro = "regente" | "coralista";
export type StatusMembro = "convidado" | "ativo";

export interface MembroCoral {
  id: string;
  coralId: string;
  nome: string;
  email: string;
  papel: PapelMembro;
  naipe: Naipe | null;
  status: StatusMembro;
  convidadoEm: string;
}
