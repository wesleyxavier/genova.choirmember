import { MAX_PDF_BYTES, type TipoArquivo } from "../constants/choir.constants";
import type { ArquivoMusica } from "../entities/arquivo-musica";
import type { Musica } from "../entities/coral";
import { ArquivoLimiteError } from "../errors/domain.error";

export function normalizarTextoBusca(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export type SituacaoMusica = "Pronta" | "Sem PDF" | "Sem áudio" | "Em edição";

export function calcularSituacaoMusica(musica: Pick<Musica, "publicada" | "arquivos">): SituacaoMusica {
  if (!musica.publicada) return "Em edição";
  const ativos = musica.arquivos.filter((a) => a.ativo);
  const temPdf = ativos.some((a) => a.tipo === "pdf");
  const temAudio = ativos.some((a) => a.tipo === "audio");
  if (!temPdf && !temAudio) return "Em edição";
  if (!temPdf) return "Sem PDF";
  if (!temAudio) return "Sem áudio";
  return "Pronta";
}

export interface PendenciaMusica {
  musicaId: string;
  titulo: string;
  situacao: Exclude<SituacaoMusica, "Pronta">;
}

export function listarPendenciasAtencao(musicas: Musica[]): PendenciaMusica[] {
  return musicas
    .map((m) => ({
      musicaId: m.id,
      titulo: m.titulo,
      situacao: calcularSituacaoMusica(m),
    }))
    .filter((item): item is PendenciaMusica => item.situacao !== "Pronta");
}

export function classificarMarcadorMusica(
  criadoEm: string,
  atualizadaEm: string,
  ultimaVisitaIso: string | null,
  jaAberta: boolean
): "Novo" | "Atualizado" | null {
  if (jaAberta) return null;
  if (!ultimaVisitaIso) return "Novo";

  const ultima = new Date(ultimaVisitaIso).getTime();
  const criado = new Date(criadoEm).getTime();
  const atualizado = new Date(atualizadaEm).getTime();

  if (criado > ultima) return "Novo";
  if (atualizado > ultima) return "Atualizado";
  return null;
}

export function validarArquivoUpload(tipo: TipoArquivo, tamanhoBytes: number): void {
  if (tipo === "pdf" && tamanhoBytes > MAX_PDF_BYTES) {
    throw new ArquivoLimiteError("PDF deve ter no máximo 10 MB.");
  }
}

export function formatarTamanhoArquivo(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(1).replace(".", ",")} MB`;
}

export function resumirFaixasAudio(arquivos: ArquivoMusica[]): string {
  const audios = arquivos.filter((a) => a.tipo === "audio" && a.ativo);
  if (audios.length === 0) return "Sem áudios";
  return audios.map((a) => a.rotulo).join(" • ");
}
