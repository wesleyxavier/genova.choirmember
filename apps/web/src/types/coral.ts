export type Naipe = "Soprano" | "Contralto" | "Tenor" | "Baixo";

export type RotuloAudio = "Todos" | Naipe | "Playback";

export type TipoArquivo = "pdf" | "audio" | "pacote";

export type PapelMembro = "regente" | "coralista";

export const NAIPES: Naipe[] = ["Soprano", "Contralto", "Tenor", "Baixo"];

export const ROTULOS_AUDIO: RotuloAudio[] = [
  "Todos",
  "Soprano",
  "Contralto",
  "Tenor",
  "Baixo",
  "Playback",
];

export interface Coral {
  id: string;
  slug: string;
  nome: string;
  igreja: string;
  limite_mb: number;
  usado_mb: number;
}

export interface Pasta {
  id: string;
  coral_id: string;
  nome: string;
  ordem: number;
  arquivada: boolean;
}

export interface ArquivoMusica {
  id: string;
  musica_id: string;
  tipo: TipoArquivo;
  rotulo: "PDF" | RotuloAudio | "Pacote";
  caminho: string;
  tamanho_bytes: number;
  ativo: boolean;
  enviado_em: string;
}

export interface Musica {
  id: string;
  coral_id: string;
  pasta_id: string;
  titulo: string;
  observacao: string | null;
  duracao_segundos: number | null;
  publicada: boolean;
  atualizada_em: string;
  removida_em: string | null;
  criado_em: string;
  arquivos?: ArquivoMusica[];
}

export interface LoopAB {
  a: number | null;
  b: number | null;
  ativo: boolean;
}
