import type { StatusApresentacao } from "../constants/choir.constants";

export interface SalvarApresentacaoDto {
  id?: string;
  coralId: string;
  nome: string;
  status: StatusApresentacao;
  ordem?: number;
  driveUrl?: string | null;
}

export interface SalvarMusicaDto {
  id?: string;
  coralId: string;
  apresentacaoId: string;
  titulo: string;
  observacao?: string | null;
  publicada?: boolean;
  possuiTreino?: boolean;
}
