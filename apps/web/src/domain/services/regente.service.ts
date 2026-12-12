import type { Musica } from "../entities/coral";
import type { MembroCoral } from "../entities/membro";

export const LIMITE_ESPACO_CORAL_BYTES = 300 * 1024 * 1024;
export const RETENCAO_LIXEIRA_DIAS = 30;
const MS_POR_DIA = 24 * 60 * 60 * 1000;
const EMAIL_BASICO_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function calcularUsoEspacoBytes(musicas: Musica[]): number {
  return musicas.reduce(
    (total, musica) =>
      total +
      musica.arquivos
        .filter((arquivo) => arquivo.ativo)
        .reduce((subtotal, arquivo) => subtotal + Math.max(0, arquivo.tamanhoBytes), 0),
    0
  );
}

export function verificarCotaDisponivel(
  usadoBytes: number,
  novoArquivoBytes: number,
  limiteBytes: number = LIMITE_ESPACO_CORAL_BYTES
): boolean {
  if (!Number.isFinite(usadoBytes) || !Number.isFinite(novoArquivoBytes) || !Number.isFinite(limiteBytes)) {
    return false;
  }
  if (novoArquivoBytes < 0 || usadoBytes < 0 || limiteBytes <= 0) {
    return false;
  }
  return usadoBytes + novoArquivoBytes <= limiteBytes;
}

export function calcularDiasRestantesLixeira(
  excluidaEmIso: string,
  agoraMs: number = Date.now()
): number {
  const excluidaMs = new Date(excluidaEmIso).getTime();
  if (Number.isNaN(excluidaMs)) return 0;
  const expiraMs = excluidaMs + RETENCAO_LIXEIRA_DIAS * MS_POR_DIA;
  const restanteMs = expiraMs - agoraMs;
  if (restanteMs <= 0) return 0;
  return Math.min(RETENCAO_LIXEIRA_DIAS, Math.ceil(restanteMs / MS_POR_DIA));
}

export interface ResultadoParseEmails {
  validos: string[];
  invalidos: string[];
}

export function parsearEmailsConvite(texto: string): ResultadoParseEmails {
  const tokens = texto
    .split(/[\r\n,;]+/)
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item.length > 0);

  const validosSet = new Set<string>();
  const invalidosSet = new Set<string>();

  for (const token of tokens) {
    if (EMAIL_BASICO_REGEX.test(token)) {
      validosSet.add(token);
    } else {
      invalidosSet.add(token);
    }
  }

  return {
    validos: Array.from(validosSet),
    invalidos: Array.from(invalidosSet),
  };
}

export function podeAlterarOuRemoverMembro(membros: MembroCoral[], alvoId: string): boolean {
  const alvo = membros.find((membro) => membro.id === alvoId);
  if (!alvo) return false;
  if (alvo.papel !== "regente") return true;

  const regentesAtivosOuConvidados = membros.filter(
    (membro) =>
      membro.papel === "regente" && (membro.status === "ativo" || membro.status === "convidado")
  );
  return regentesAtivosOuConvidados.length > 1;
}

export function gerarMensagemConviteWhatsapp(nomeCoral: string, linkApp: string): string {
  return `Olá! Você foi convidado(a) para o Kit de Ensaio do ${nomeCoral}. Acesse pelo link ${linkApp} usando sua conta Google para ouvir os áudios por naipe e acompanhar a partitura.`;
}
