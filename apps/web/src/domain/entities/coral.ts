import type { ArquivoMusica } from "./arquivo-musica";

export interface Coral {
  id: string;
  slug: string;
  nome: string;
  igreja: string;
  recadoRegente: string | null;
}

export interface Apresentacao {
  id: string;
  coralId: string;
  nome: string;
  status: "atual" | "passado";
  ordem: number;
  driveUrl: string | null;
}

export interface Musica {
  id: string;
  coralId: string;
  apresentacaoId: string;
  titulo: string;
  observacao: string | null;
  publicada: boolean;
  atualizadaEm: string;
  criadoEm: string;
  arquivos: ArquivoMusica[];
}
