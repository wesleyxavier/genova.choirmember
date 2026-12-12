import { describe, expect, it } from "vitest";
import type { NotaTreino, ProgressoDesafio } from "../entities/treino";
import {
  avaliarConquistasDesbloqueadas,
  calcularDesvioCents,
  calcularXpTreino,
  compararComPartituraOficial,
  formatarDesvioCents,
  frequenciaHzParaMidi,
  gerarNotasMapeamentoMp3,
  midiParaFrequenciaHz,
  midiParaNomeNota,
  parsearPartituraImportada,
  validarPacoteTreino,
} from "./treino.service";

describe("treino.service", () => {
  describe("conversões MIDI / Hz / Nome da nota", () => {
    it("converte MIDI para frequência em Hz (Lá4 = 440 Hz)", () => {
      expect(midiParaFrequenciaHz(69)).toBeCloseTo(440, 2);
      expect(midiParaFrequenciaHz(60)).toBeCloseTo(261.63, 2);
      expect(midiParaFrequenciaHz(67)).toBeCloseTo(392.0, 1);
    });

    it("converte frequência Hz para MIDI arredondado", () => {
      expect(frequenciaHzParaMidi(440)).toBe(69);
      expect(frequenciaHzParaMidi(261.63)).toBe(60);
      expect(frequenciaHzParaMidi(392)).toBe(67);
      expect(frequenciaHzParaMidi(0)).toBe(0);
      expect(frequenciaHzParaMidi(-10)).toBe(0);
    });

    it("converte MIDI para nome da nota em português com oitava", () => {
      expect(midiParaNomeNota(60)).toBe("Dó4");
      expect(midiParaNomeNota(67)).toBe("Sol4");
      expect(midiParaNomeNota(69)).toBe("Lá4");
      expect(midiParaNomeNota(61)).toBe("Dó#4");
      expect(midiParaNomeNota(72)).toBe("Dó5");
    });
  });

  describe("calcularDesvioCents", () => {
    it("retorna no_tom quando dentro da tolerância considerando oitavaOffset", () => {
      const freqSol4 = midiParaFrequenciaHz(67);
      const resExato = calcularDesvioCents(freqSol4, 67, 0, 50);
      expect(resExato).toEqual({ cents: 0, status: "no_tom" });

      // Cantando uma oitava abaixo (Sol3) com oitavaOffset = -1
      const freqSol3 = midiParaFrequenciaHz(55);
      const resOitava = calcularDesvioCents(freqSol3, 67, -1, 25);
      expect(resOitava).toEqual({ cents: 0, status: "no_tom" });
    });

    it("classifica acima e abaixo fora da tolerância", () => {
      // +40 cents acima de Lá4 (440 Hz)
      const freqAcima = 440 * Math.pow(2, 40 / 1200);
      const resPro = calcularDesvioCents(freqAcima, 69, 0, 25);
      expect(resPro.cents).toBe(40);
      expect(resPro.status).toBe("acima");

      // Mesmo +40c no modo Suave (±50c) é no_tom
      const resSuave = calcularDesvioCents(freqAcima, 69, 0, 50);
      expect(resSuave.status).toBe("no_tom");

      // -60 cents abaixo de Lá4
      const freqAbaixo = 440 * Math.pow(2, -60 / 1200);
      const resAbaixo = calcularDesvioCents(freqAbaixo, 69, 0, 50);
      expect(resAbaixo.cents).toBe(-60);
      expect(resAbaixo.status).toBe("abaixo");
    });

    it("formata desvio em cents com sinal explícito", () => {
      expect(formatarDesvioCents(4)).toBe("+4c");
      expect(formatarDesvioCents(-12)).toBe("-12c");
      expect(formatarDesvioCents(0)).toBe("0c");
    });
  });

  describe("validarPacoteTreino", () => {
    const notasValidas: NotaTreino[] = [
      { id: "n1", inicioSeg: 0.5, duracaoSeg: 1.0, midi: 67, silaba: "A-", origem: "partitura" },
      { id: "n2", inicioSeg: 1.5, duracaoSeg: 1.0, midi: 69, silaba: "le-", origem: "partitura" },
    ];

    it("aprova pacote válido sem sobreposição e com sílabas preenchidas", () => {
      expect(validarPacoteTreino(notasValidas, 10)).toEqual({ valido: true, erros: [] });
    });

    it("detecta lista vazia, sobreposição, sílaba vazia e nota fora da duração", () => {
      expect(validarPacoteTreino([], 10).valido).toBe(false);

      const comErros: NotaTreino[] = [
        { id: "n1", inicioSeg: 0.5, duracaoSeg: 1.5, midi: 67, silaba: "  ", origem: "audio" },
        { id: "n2", inicioSeg: 1.2, duracaoSeg: 1.0, midi: 69, silaba: "le-", origem: "audio" },
        { id: "n3", inicioSeg: 4.5, duracaoSeg: 1.0, midi: 71, silaba: "luia", origem: "audio" },
      ];
      const resultado = validarPacoteTreino(comErros, 5.0);
      expect(resultado.valido).toBe(false);
      expect(resultado.erros.some((e) => e.toLowerCase().includes("sílaba"))).toBe(true);
      expect(resultado.erros.some((e) => e.toLowerCase().includes("sobreposição"))).toBe(true);
      expect(resultado.erros.some((e) => e.toLowerCase().includes("duração"))).toBe(true);
    });
  });

  describe("compararComPartituraOficial", () => {
    const oficiais: NotaTreino[] = [
      { id: "o1", inicioSeg: 0.5, duracaoSeg: 0.8, midi: 67, silaba: "A-", origem: "partitura" },
      { id: "o2", inicioSeg: 1.5, duracaoSeg: 0.8, midi: 69, silaba: "le-", origem: "partitura" },
      { id: "o3", inicioSeg: 2.5, duracaoSeg: 1.0, midi: 71, silaba: "lu-", origem: "partitura" },
      { id: "o4", inicioSeg: 3.5, duracaoSeg: 1.2, midi: 72, silaba: "ia", origem: "partitura" },
    ];

    it("retorna 100% de aderência quando extraídas coincidem com oficiais", () => {
      const res = compararComPartituraOficial(oficiais, oficiais);
      expect(res.aderenciaPercentual).toBe(100);
      expect(res.divergencias).toHaveLength(0);
    });

    it("aponta divergências de altura/tempo e calcula aderência parcial", () => {
      const extraidas: NotaTreino[] = [
        { ...oficiais[0], origem: "audio" },
        { ...oficiais[1], midi: 70, origem: "audio" },
        { ...oficiais[2], origem: "audio" },
        { ...oficiais[3], inicioSeg: 4.2, origem: "audio" },
      ];
      const res = compararComPartituraOficial(extraidas, oficiais);
      expect(res.aderenciaPercentual).toBe(50);
      expect(res.divergencias).toHaveLength(2);
    });
  });

  describe("calcularXpTreino e conquistas", () => {
    it("calcula XP proporcional à porcentagem dentro da tolerância", () => {
      expect(calcularXpTreino(0)).toBe(0);
      expect(calcularXpTreino(50)).toBe(50);
      expect(calcularXpTreino(92)).toBe(92);
      expect(calcularXpTreino(130)).toBe(100);
      expect(calcularXpTreino(-5)).toBe(0);
    });

    it("avalia conquistas desbloqueadas com base no progresso", () => {
      const progresso: ProgressoDesafio = {
        xpTotal: 180,
        ofensivaDias: 7,
        musicasConcluidasIds: ["mus-aleluia", "mus-firme-promessas", "mus-castelo-forte"],
        conquistasIds: [],
        latenciaMs: 24,
        tipoFone: "com_fio",
      };
      const ids = avaliarConquistasDesbloqueadas(progresso, 95);
      expect(ids).toContain("primeira-nota");
      expect(ids).toContain("afinacao-ouro");
      expect(ids).toContain("ofensiva-7");
      expect(ids).toContain("repertorio-3");
    });
  });

  describe("importação de partitura e mapeamento MP3", () => {
    it("importa partitura JSON válida", () => {
      const json = JSON.stringify([
        { inicioSeg: 0.5, duracaoSeg: 0.8, midi: 67, silaba: "A-" },
        { inicioSeg: 1.4, duracaoSeg: 0.8, midi: 69, silaba: "le-" },
      ]);
      const notas = parsearPartituraImportada(json);
      expect(notas).toHaveLength(2);
      expect(notas[0].origem).toBe("partitura");
      expect(notas[1].silaba).toBe("le-");
    });

    it("importa MusicXML simplificado extraindo notas e sílabas", () => {
      const xml = `<score-partwise><part><measure>
        <note><pitch><step>G</step><octave>4</octave></pitch><duration>2</duration><lyric><text>A-</text></lyric></note>
        <note><pitch><step>A</step><octave>4</octave></pitch><duration>2</duration><lyric><text>mén</text></lyric></note>
      </measure></part></score-partwise>`;
      const notas = parsearPartituraImportada(xml);
      expect(notas).toHaveLength(2);
      expect(notas[0].midi).toBe(67);
      expect(notas[0].silaba).toBe("A-");
      expect(notas[1].midi).toBe(69);
      expect(notas[1].silaba).toBe("mén");
    });

    it("gera notas de mapeamento MP3 marcadas com origem audio", () => {
      const notas = gerarNotasMapeamentoMp3(16, "Soprano");
      expect(notas.length).toBeGreaterThanOrEqual(4);
      expect(notas.every((n) => n.origem === "audio")).toBe(true);
    });
  });
});
