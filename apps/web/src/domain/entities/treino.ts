import type { Naipe } from "../constants/choir.constants";

export type OrigemNotaTreino = "partitura" | "audio" | "manual";

export interface NotaTreino {
  id: string;
  inicioSeg: number;
  duracaoSeg: number;
  midi: number;
  silaba: string;
  origem: OrigemNotaTreino;
}

export interface PacoteTreino {
  id: string;
  musicaId: string;
  naipe: Naipe;
  offsetMs: number;
  duracaoTotalSeg: number;
  precisaRevisao: boolean;
  publicado: boolean;
  notas: NotaTreino[];
  notasOficiais?: NotaTreino[];
  atualizadoEm: string;
}

export type TipoFone = "com_fio" | "bluetooth" | "sem_fone";

export interface ProgressoDesafio {
  xpTotal: number;
  ofensivaDias: number;
  musicasConcluidasIds: string[];
  conquistasIds: string[];
  latenciaMs: number;
  tipoFone: TipoFone;
  ultimaAtividadeData?: string | null;
}

export interface ConquistaDefinicao {
  id: string;
  titulo: string;
  descricao: string;
  icone: "mic" | "flame" | "trophy" | "star" | "music";
}
