import type { Naipe } from "../constants/choir.constants";
import type {
  ConquistaDefinicao,
  NotaTreino,
  ProgressoDesafio,
} from "../entities/treino";

const NOMES_NOTAS_PT = [
  "Dó",
  "Dó#",
  "Ré",
  "Ré#",
  "Mi",
  "Fá",
  "Fá#",
  "Sol",
  "Sol#",
  "Lá",
  "Lá#",
  "Si",
] as const;

const STEP_TO_SEMITONE: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

export type StatusAfinacao = "no_tom" | "acima" | "abaixo";

export interface ResultadoDesvioCents {
  cents: number;
  status: StatusAfinacao;
}

export interface ResultadoValidacaoPacote {
  valido: boolean;
  erros: string[];
}

export interface DivergenciaPartitura {
  indice: number;
  inicioSeg: number;
  midiOficial: number;
  midiExtraido: number | null;
  motivo: string;
}

export interface ResultadoComparacaoPartitura {
  aderenciaPercentual: number;
  divergencias: DivergenciaPartitura[];
}

export const CONQUISTAS_CATALOGO: ConquistaDefinicao[] = [
  {
    id: "primeira-nota",
    titulo: "Primeira Nota",
    descricao: "Concluiu seu primeiro treino de afinação.",
    icone: "mic",
  },
  {
    id: "afinacao-ouro",
    titulo: "Afinação de Ouro",
    descricao: "Atingiu 90% ou mais no tom em um treino.",
    icone: "star",
  },
  {
    id: "ofensiva-7",
    titulo: "7 Dias Seguidos",
    descricao: "Manteve ofensiva ativa por 7 dias.",
    icone: "flame",
  },
  {
    id: "repertorio-3",
    titulo: "Naipe Firme",
    descricao: "Concluiu 3 músicas na trilha de desafios.",
    icone: "music",
  },
  {
    id: "xp-300",
    titulo: "Mestre do Ensaio",
    descricao: "Acumulou 300 XP ou mais no Modo Desafio.",
    icone: "trophy",
  },
];

export function midiParaFrequenciaHz(midi: number): number {
  if (!Number.isFinite(midi)) return 440;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function frequenciaHzParaMidi(hz: number): number {
  if (!Number.isFinite(hz) || hz <= 0) return 0;
  return Math.round(69 + 12 * Math.log2(hz / 440));
}

export function midiParaNomeNota(midi: number): string {
  if (!Number.isFinite(midi)) return "Dó4";
  const arredondado = Math.round(midi);
  const indice = ((arredondado % 12) + 12) % 12;
  const oitava = Math.floor(arredondado / 12) - 1;
  return `${NOMES_NOTAS_PT[indice]}${oitava}`;
}

export function calcularDesvioCents(
  hzCantado: number,
  midiAlvo: number,
  oitavaOffset = 0,
  toleranciaCents = 50
): ResultadoDesvioCents {
  if (!Number.isFinite(hzCantado) || hzCantado <= 0) {
    return { cents: 0, status: "abaixo" };
  }
  const midiComOitava = midiAlvo + oitavaOffset * 12;
  const freqAlvo = midiParaFrequenciaHz(midiComOitava);
  const cents = Math.round(1200 * Math.log2(hzCantado / freqAlvo));
  const status: StatusAfinacao =
    Math.abs(cents) <= toleranciaCents
      ? "no_tom"
      : cents > 0
        ? "acima"
        : "abaixo";

  return { cents, status };
}

export function formatarDesvioCents(cents: number): string {
  const rounded = Math.round(cents);
  if (rounded > 0) return `+${rounded}c`;
  return `${rounded}c`;
}

export function validarPacoteTreino(
  notas: NotaTreino[],
  duracaoTotalSeg: number
): ResultadoValidacaoPacote {
  const erros: string[] = [];

  if (notas.length === 0) {
    erros.push("Adicione ao menos uma nota ao pacote de treino.");
    return { valido: false, erros };
  }

  const ordenadas = [...notas].sort((a, b) => a.inicioSeg - b.inicioSeg);

  ordenadas.forEach((nota, index) => {
    const rotulo = `Nota #${index + 1} (${midiParaNomeNota(nota.midi)})`;
    if (!nota.silaba || !nota.silaba.trim()) {
      erros.push(`${rotulo}: sílaba vazia.`);
    }
    if (!Number.isFinite(nota.inicioSeg) || nota.inicioSeg < 0) {
      erros.push(`${rotulo}: início inválido.`);
    }
    if (!Number.isFinite(nota.duracaoSeg) || nota.duracaoSeg <= 0) {
      erros.push(`${rotulo}: duração deve ser maior que zero.`);
    }
    if (nota.inicioSeg + nota.duracaoSeg > duracaoTotalSeg + 0.01) {
      erros.push(
        `${rotulo}: ultrapassa a duração total (${duracaoTotalSeg.toFixed(1)}s).`
      );
    }

    if (index > 0) {
      const anterior = ordenadas[index - 1];
      const fimAnterior = anterior.inicioSeg + anterior.duracaoSeg;
      if (nota.inicioSeg < fimAnterior - 0.01) {
        erros.push(
          `Sobreposição entre nota #${index} (${anterior.silaba || "?"}) e nota #${index + 1} (${nota.silaba || "?"}).`
        );
      }
    }
  });

  return {
    valido: erros.length === 0,
    erros,
  };
}

export function compararComPartituraOficial(
  extraidas: NotaTreino[],
  oficiais: NotaTreino[]
): ResultadoComparacaoPartitura {
  if (oficiais.length === 0) {
    return {
      aderenciaPercentual: extraidas.length === 0 ? 100 : 0,
      divergencias: extraidas.map((n, indice) => ({
        indice,
        inicioSeg: n.inicioSeg,
        midiOficial: n.midi,
        midiExtraido: n.midi,
        motivo: "Partitura oficial sem notas de referência.",
      })),
    };
  }

  const oficiaisOrd = [...oficiais].sort((a, b) => a.inicioSeg - b.inicioSeg);
  const extraidasOrd = [...extraidas].sort((a, b) => a.inicioSeg - b.inicioSeg);
  const divergencias: DivergenciaPartitura[] = [];
  let matches = 0;

  oficiaisOrd.forEach((oficial, indice) => {
    let melhor: NotaTreino | null = null;
    let menorDiffTempo = Number.POSITIVE_INFINITY;

    for (const ext of extraidasOrd) {
      const diffTempo = Math.abs(ext.inicioSeg - oficial.inicioSeg);
      if (diffTempo < menorDiffTempo) {
        menorDiffTempo = diffTempo;
        melhor = ext;
      }
    }

    if (!melhor || menorDiffTempo > 0.35) {
      divergencias.push({
        indice,
        inicioSeg: oficial.inicioSeg,
        midiOficial: oficial.midi,
        midiExtraido: null,
        motivo: `Nota ausente ou deslocada em ${oficial.inicioSeg.toFixed(1)}s (${midiParaNomeNota(oficial.midi)}).`,
      });
      return;
    }

    if (melhor.midi !== oficial.midi) {
      divergencias.push({
        indice,
        inicioSeg: oficial.inicioSeg,
        midiOficial: oficial.midi,
        midiExtraido: melhor.midi,
        motivo: `Altura divergente em ${oficial.inicioSeg.toFixed(1)}s: esperado ${midiParaNomeNota(oficial.midi)}, encontrado ${midiParaNomeNota(melhor.midi)}.`,
      });
      return;
    }

    matches += 1;
  });

  const aderenciaPercentual = Math.round((matches / oficiaisOrd.length) * 100);
  return { aderenciaPercentual, divergencias };
}

export function calcularXpTreino(percentualNoTom: number): number {
  if (!Number.isFinite(percentualNoTom)) return 0;
  const clamped = Math.max(0, Math.min(100, percentualNoTom));
  return Math.round(clamped);
}

export function avaliarConquistasDesbloqueadas(
  progresso: ProgressoDesafio,
  percentualUltimoTreino?: number
): string[] {
  const ids = new Set<string>(progresso.conquistasIds);
  if (progresso.musicasConcluidasIds.length >= 1 || (percentualUltimoTreino ?? 0) > 0) {
    ids.add("primeira-nota");
  }
  if ((percentualUltimoTreino ?? 0) >= 90) {
    ids.add("afinacao-ouro");
  }
  if (progresso.ofensivaDias >= 7) {
    ids.add("ofensiva-7");
  }
  if (progresso.musicasConcluidasIds.length >= 3) {
    ids.add("repertorio-3");
  }
  if (progresso.xpTotal >= 300) {
    ids.add("xp-300");
  }
  return Array.from(ids);
}

export function parsearPartituraImportada(conteudo: string): NotaTreino[] {
  const trimmed = conteudo.trim();
  if (!trimmed) {
    throw new Error("Arquivo de partitura vazio.");
  }

  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    const parsed = JSON.parse(trimmed) as
      | Array<Partial<NotaTreino>>
      | { notas?: Array<Partial<NotaTreino>> };
    const lista = Array.isArray(parsed) ? parsed : parsed.notas;
    if (!Array.isArray(lista) || lista.length === 0) {
      throw new Error("JSON sem lista de notas válida.");
    }
    return lista.map((item, idx) => ({
      id: item.id || `imp-${Date.now()}-${idx}`,
      inicioSeg: Number(item.inicioSeg ?? idx * 1.0),
      duracaoSeg: Math.max(0.2, Number(item.duracaoSeg ?? 0.8)),
      midi: Number(item.midi ?? 67),
      silaba: String(item.silaba ?? `lá`).trim() || "lá",
      origem: "partitura",
    }));
  }

  if (trimmed.includes("<note")) {
    const noteMatches = [...trimmed.matchAll(/<note[^>]*>([\s\S]*?)<\/note>/gi)];
    if (noteMatches.length === 0) {
      throw new Error("MusicXML sem elementos <note> válidos.");
    }
    let cursorSeg = 0.5;
    const notas: NotaTreino[] = [];
    noteMatches.forEach((match, idx) => {
      const bloco = match[1];
      if (/<rest\b/i.test(bloco)) {
        cursorSeg += 0.5;
        return;
      }
      const stepMatch = bloco.match(/<step>([A-G])<\/step>/i);
      const octaveMatch = bloco.match(/<octave>(\d)<\/octave>/i);
      if (!stepMatch || !octaveMatch) return;

      const alterMatch = bloco.match(/<alter>(-?\d+)<\/alter>/i);
      const durMatch = bloco.match(/<duration>(\d+(?:\.\d+)?)<\/duration>/i);
      const lyricMatch = bloco.match(/<text>([^<]+)<\/text>/i);

      const step = stepMatch[1].toUpperCase();
      const octave = Number(octaveMatch[1]);
      const alter = alterMatch ? Number(alterMatch[1]) : 0;
      const midi = (octave + 1) * 12 + (STEP_TO_SEMITONE[step] ?? 0) + alter;
      const duracaoSeg = durMatch ? Math.max(0.3, Number(durMatch[1]) * 0.45) : 0.9;
      const silaba = lyricMatch ? lyricMatch[1].trim() : "lá";

      notas.push({
        id: `xml-${Date.now()}-${idx}`,
        inicioSeg: Number(cursorSeg.toFixed(2)),
        duracaoSeg: Number(duracaoSeg.toFixed(2)),
        midi,
        silaba,
        origem: "partitura",
      });
      cursorSeg += duracaoSeg + 0.1;
    });

    if (notas.length === 0) {
      throw new Error("Nenhuma nota cantável encontrada no MusicXML.");
    }
    return notas;
  }

  throw new Error("Formato não suportado. Use JSON ou MusicXML.");
}

export function gerarNotasMapeamentoMp3(
  duracaoTotalSeg: number,
  naipe: Naipe
): NotaTreino[] {
  const basePorNaipe: Record<Naipe, number[]> = {
    Soprano: [67, 69, 71, 72, 71, 69, 67, 67],
    Contralto: [62, 64, 65, 67, 65, 64, 62, 62],
    Tenor: [55, 57, 59, 60, 59, 57, 55, 55],
    Baixo: [48, 50, 52, 55, 52, 50, 48, 48],
  };
  const silabas = ["A-", "le-", "lu-", "ia,", "lou-", "ve-", "mos", "já"];
  const melodia = basePorNaipe[naipe];
  const qtd = Math.min(
    melodia.length,
    Math.max(4, Math.floor((duracaoTotalSeg - 1) / 1.5))
  );
  const passo = Math.max(1.0, (duracaoTotalSeg - 1) / qtd);

  return Array.from({ length: qtd }, (_, i) => {
    const inicio = Number((0.5 + i * passo).toFixed(2));
    const duracao = Number(Math.min(1.2, passo * 0.78).toFixed(2));
    return {
      id: `mp3-${naipe.toLowerCase()}-${i + 1}`,
      inicioSeg: inicio,
      duracaoSeg: duracao,
      midi: melodia[i % melodia.length],
      silaba: silabas[i % silabas.length],
      origem: "audio",
    };
  });
}

export function detectarPitchAutocorrelacao(
  buffer: Float32Array,
  sampleRate: number
): number | null {
  let rms = 0;
  for (let i = 0; i < buffer.length; i++) {
    rms += buffer[i] * buffer[i];
  }
  rms = Math.sqrt(rms / buffer.length);
  if (rms < 0.015) return null;

  const minLag = Math.floor(sampleRate / 1000);
  const maxLag = Math.min(Math.floor(sampleRate / 65), Math.floor(buffer.length / 2));

  let melhorLag = -1;
  let melhorCorrelacao = 0;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let soma = 0;
    let energiaA = 0;
    let energiaB = 0;
    const limite = buffer.length - lag;
    for (let i = 0; i < limite; i++) {
      soma += buffer[i] * buffer[i + lag];
      energiaA += buffer[i] * buffer[i];
      energiaB += buffer[i + lag] * buffer[i + lag];
    }
    const denom = Math.sqrt(energiaA * energiaB);
    const corr = denom > 0 ? soma / denom : 0;
    if (corr > melhorCorrelacao) {
      melhorCorrelacao = corr;
      melhorLag = lag;
    }
  }

  if (melhorLag <= 0 || melhorCorrelacao < 0.8) return null;
  return sampleRate / melhorLag;
}
