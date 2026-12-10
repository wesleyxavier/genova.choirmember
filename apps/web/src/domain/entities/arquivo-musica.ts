import type { RotuloAudio, TipoArquivo } from "../constants/choir.constants";

export interface ArquivoMusica {
  id: string;
  musicaId: string;
  tipo: TipoArquivo;
  rotulo: "PDF" | RotuloAudio;
  nomeArquivo: string;
  storageKey: string;
  mimeType: string;
  tamanhoBytes: number;
  ativo: boolean;
  enviadoEm: string;
}
