export interface EstadoAB {
  a: number | null;
  b: number | null;
}

export interface EstadoTentativasCodigo {
  falhasConsecutivas: number;
  bloqueadoAteMs: number | null;
}

export const MAX_TENTATIVAS_CODIGO = 5;
export const BLOQUEIO_CODIGO_MS = 60_000;

export function normalizarCodigoCoral(codigo: string): string {
  return codigo.replace(/\s+/g, "").toUpperCase();
}

export function validarCodigoCoral(digitado: string, esperado: string): boolean {
  const normDigitado = normalizarCodigoCoral(digitado);
  const normEsperado = normalizarCodigoCoral(esperado);
  return normDigitado.length > 0 && normDigitado === normEsperado;
}

export function formatarTempoMMSS(segundos: number): string {
  if (!Number.isFinite(segundos) || segundos < 0) return "00:00";
  const total = Math.floor(segundos);
  const min = Math.floor(total / 60);
  const seg = total % 60;
  return `${String(min).padStart(2, "0")}:${String(seg).padStart(2, "0")}`;
}

export function calcularProximoEstadoAB(estadoAtual: EstadoAB, tempoAtual: number): EstadoAB {
  const tempoValido = Number.isFinite(tempoAtual) && tempoAtual > 0 ? tempoAtual : 0;

  if (estadoAtual.a === null) {
    return { a: tempoValido, b: null };
  }

  if (estadoAtual.b === null) {
    if (tempoValido < estadoAtual.a) {
      return { a: tempoValido, b: estadoAtual.a };
    }
    return { a: estadoAtual.a, b: tempoValido };
  }

  return { a: null, b: null };
}

export function registrarTentativaCodigo(
  estado: EstadoTentativasCodigo,
  sucesso: boolean,
  agoraMs: number
): EstadoTentativasCodigo {
  if (estado.bloqueadoAteMs !== null && agoraMs < estado.bloqueadoAteMs) {
    return estado;
  }

  if (sucesso) {
    return { falhasConsecutivas: 0, bloqueadoAteMs: null };
  }

  const falhas = estado.falhasConsecutivas + 1;
  if (falhas >= MAX_TENTATIVAS_CODIGO) {
    return { falhasConsecutivas: 0, bloqueadoAteMs: agoraMs + BLOQUEIO_CODIGO_MS };
  }

  return { falhasConsecutivas: falhas, bloqueadoAteMs: null };
}

export function obterSegundosRestantesBloqueio(
  bloqueadoAteMs: number | null,
  agoraMs: number
): number {
  if (bloqueadoAteMs === null || agoraMs >= bloqueadoAteMs) return 0;
  return Math.ceil((bloqueadoAteMs - agoraMs) / 1000);
}
