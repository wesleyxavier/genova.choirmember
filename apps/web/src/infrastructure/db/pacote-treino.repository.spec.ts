import { beforeEach, describe, expect, it } from "vitest";
import {
  MUSICA_SEED_TREINO_ID,
  PacoteTreinoRepository,
} from "./pacote-treino.repository";

describe("PacoteTreinoRepository", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("carrega seed inicial publicado para Aleluia nos 4 naipes", () => {
    const repo = new PacoteTreinoRepository();
    const pacotes = repo.listarPorMusica(MUSICA_SEED_TREINO_ID);
    expect(pacotes).toHaveLength(4);
    expect(pacotes.every((p) => p.publicado)).toBe(true);
    expect(repo.listarMusicasIdsComTreinoPublicado()).toContain(MUSICA_SEED_TREINO_ID);
  });

  it("salva pacote customizado, calibração e progresso no modo desafio", () => {
    const repo = new PacoteTreinoRepository();
    const novo = repo.salvarPacote({
      id: "pac-firme-soprano",
      musicaId: "mus-firme-promessas",
      naipe: "Soprano",
      offsetMs: 40,
      duracaoTotalSeg: 12,
      precisaRevisao: false,
      publicado: true,
      notas: [
        {
          id: "n1",
          inicioSeg: 0.5,
          duracaoSeg: 1.0,
          midi: 67,
          silaba: "Fir-",
          origem: "manual",
        },
      ],
      atualizadoEm: new Date().toISOString(),
    });

    expect(novo.offsetMs).toBe(40);
    expect(repo.obterPorMusicaENaipe("mus-firme-promessas", "Soprano")?.notas).toHaveLength(1);

    const cal = repo.salvarCalibracao(32, "bluetooth");
    expect(cal.latenciaMs).toBe(32);
    expect(cal.tipoFone).toBe("bluetooth");

    const semDesafio = repo.registrarTreinoConcluido(MUSICA_SEED_TREINO_ID, 95, false);
    expect(semDesafio.xpGanho).toBe(0);

    const comDesafio = repo.registrarTreinoConcluido(MUSICA_SEED_TREINO_ID, 95, true);
    expect(comDesafio.xpGanho).toBe(95);
    expect(comDesafio.progresso.xpTotal).toBe(95);
    expect(comDesafio.progresso.musicasConcluidasIds).toContain(MUSICA_SEED_TREINO_ID);
    expect(comDesafio.novasConquistas).toContain("primeira-nota");
    expect(comDesafio.novasConquistas).toContain("afinacao-ouro");
  });
});
