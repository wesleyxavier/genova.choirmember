export type RotuloAudio =
  | "Completa"
  | "Sem vocais"
  | "Soprano"
  | "Contralto"
  | "Tenor"
  | "Baixo";

export type TipoArquivo = "pdf" | "audio";

export type StatusApresentacao = "atual" | "passado";

export type UserRole = "regente" | "coralista";

export const ROTULOS_AUDIO: RotuloAudio[] = [
  "Completa",
  "Sem vocais",
  "Soprano",
  "Contralto",
  "Tenor",
  "Baixo",
];

export const MAX_PDF_BYTES = 10 * 1024 * 1024;
export const MAX_OBSERVACAO_LENGTH = 200;
