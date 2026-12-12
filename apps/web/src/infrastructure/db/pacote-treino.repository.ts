import { NAIPES, type Naipe } from "@/domain/constants/choir.constants";
import type {
  NotaTreino,
  PacoteTreino,
  ProgressoDesafio,
  TipoFone,
} from "@/domain/entities/treino";
import {
  avaliarConquistasDesbloqueadas,
  calcularXpTreino,
} from "@/domain/services/treino.service";

const STORAGE_PACOTES_KEY = "choirmember_pacotes_treino_v1";
const STORAGE_PROGRESSO_KEY = "choirmember_progresso_desafio_v1";
const STORAGE_SEED_FLAG = "choirmember_pacotes_seed_v1";

export const MUSICA_SEED_TREINO_ID = "mus-aleluia";

const PROGRESSO_PADRAO: ProgressoDesafio = {
  xpTotal: 0,
  ofensivaDias: 1,
  musicasConcluidasIds: [],
  conquistasIds: [],
  latenciaMs: 24,
  tipoFone: "com_fio",
  ultimaAtividadeData: null,
};

function criarNotasSeedAleluia(naipe: Naipe): NotaTreino[] {
  const melodiaPorNaipe: Record<Naipe, number[]> = {
    Soprano: [67, 69, 71, 72, 71, 69, 67, 69, 71, 67],
    Contralto: [62, 64, 66, 67, 66, 64, 62, 64, 66, 62],
    Tenor: [55, 57, 59, 60, 59, 57, 55, 57, 59, 55],
    Baixo: [48, 50, 52, 55, 52, 50, 48, 50, 52, 48],
  };
  const silabas = ["A-", "le-", "lu-", "ia,", "lou-", "ve-", "mos", "ao", "Se-", "nhor"];
  const duracoes = [0.9, 0.9, 0.9, 1.3, 0.9, 0.9, 1.0, 0.8, 0.9, 1.5];
  let tempo = 0.6;

  return melodiaPorNaipe[naipe].map((midi, idx) => {
    const duracaoSeg = duracoes[idx];
    const nota: NotaTreino = {
      id: `seed-aleluia-${naipe.toLowerCase()}-${idx + 1}`,
      inicioSeg: Number(tempo.toFixed(2)),
      duracaoSeg,
      midi,
      silaba: silabas[idx],
      origem: "partitura",
    };
    tempo += duracaoSeg + 0.15;
    return nota;
  });
}

function criarSeedInicial(): PacoteTreino[] {
  const agora = new Date().toISOString();
  return NAIPES.map((naipe) => {
    const notas = criarNotasSeedAleluia(naipe);
    return {
      id: `pac-${MUSICA_SEED_TREINO_ID}-${naipe.toLowerCase()}`,
      musicaId: MUSICA_SEED_TREINO_ID,
      naipe,
      offsetMs: 0,
      duracaoTotalSeg: 16,
      precisaRevisao: false,
      publicado: true,
      notas,
      notasOficiais: notas.map((n) => ({ ...n })),
      atualizadoEm: agora,
    };
  });
}

let memoriaPacotes: PacoteTreino[] | null = null;
let memoriaProgresso: ProgressoDesafio | null = null;

export class PacoteTreinoRepository {
  private ensureSeeded(): PacoteTreino[] {
    if (typeof window === "undefined") {
      if (!memoriaPacotes) {
        memoriaPacotes = criarSeedInicial();
      }
      return memoriaPacotes;
    }

    const jaSeedado = window.localStorage.getItem(STORAGE_SEED_FLAG) === "1";
    const raw = window.localStorage.getItem(STORAGE_PACOTES_KEY);
    if (!jaSeedado || !raw) {
      const seed = criarSeedInicial();
      window.localStorage.setItem(STORAGE_PACOTES_KEY, JSON.stringify(seed));
      window.localStorage.setItem(STORAGE_SEED_FLAG, "1");
      return seed;
    }

    try {
      const parsed = JSON.parse(raw) as PacoteTreino[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private persistirPacotes(pacotes: PacoteTreino[]): void {
    if (typeof window === "undefined") {
      memoriaPacotes = pacotes;
      return;
    }
    window.localStorage.setItem(STORAGE_PACOTES_KEY, JSON.stringify(pacotes));
    window.localStorage.setItem(STORAGE_SEED_FLAG, "1");
  }

  listarTodos(): PacoteTreino[] {
    return this.ensureSeeded();
  }

  listarPorMusica(musicaId: string): PacoteTreino[] {
    return this.ensureSeeded().filter((p) => p.musicaId === musicaId);
  }

  listarMusicasIdsComTreinoPublicado(): string[] {
    const ids = new Set<string>();
    for (const p of this.ensureSeeded()) {
      if (p.publicado) ids.add(p.musicaId);
    }
    return Array.from(ids);
  }

  obterPorMusicaENaipe(musicaId: string, naipe: Naipe): PacoteTreino | null {
    return (
      this.ensureSeeded().find(
        (p) => p.musicaId === musicaId && p.naipe === naipe
      ) ?? null
    );
  }

  salvarPacote(pacote: PacoteTreino): PacoteTreino {
    const todos = this.ensureSeeded();
    const atualizado: PacoteTreino = {
      ...pacote,
      atualizadoEm: new Date().toISOString(),
    };
    const idx = todos.findIndex(
      (p) =>
        p.id === atualizado.id ||
        (p.musicaId === atualizado.musicaId && p.naipe === atualizado.naipe)
    );
    const proximos = [...todos];
    if (idx >= 0) {
      proximos[idx] = atualizado;
    } else {
      proximos.push(atualizado);
    }
    this.persistirPacotes(proximos);
    return atualizado;
  }

  obterProgressoDesafio(): ProgressoDesafio {
    if (typeof window === "undefined") {
      if (!memoriaProgresso) memoriaProgresso = { ...PROGRESSO_PADRAO };
      return memoriaProgresso;
    }

    const raw = window.localStorage.getItem(STORAGE_PROGRESSO_KEY);
    if (!raw) return { ...PROGRESSO_PADRAO };
    try {
      const parsed = JSON.parse(raw) as Partial<ProgressoDesafio>;
      return {
        ...PROGRESSO_PADRAO,
        ...parsed,
        musicasConcluidasIds: Array.isArray(parsed.musicasConcluidasIds)
          ? parsed.musicasConcluidasIds
          : [],
        conquistasIds: Array.isArray(parsed.conquistasIds)
          ? parsed.conquistasIds
          : [],
      };
    } catch {
      return { ...PROGRESSO_PADRAO };
    }
  }

  salvarProgressoDesafio(progresso: ProgressoDesafio): ProgressoDesafio {
    if (typeof window === "undefined") {
      memoriaProgresso = progresso;
      return progresso;
    }
    window.localStorage.setItem(STORAGE_PROGRESSO_KEY, JSON.stringify(progresso));
    return progresso;
  }

  salvarCalibracao(latenciaMs: number, tipoFone: TipoFone): ProgressoDesafio {
    const atual = this.obterProgressoDesafio();
    return this.salvarProgressoDesafio({
      ...atual,
      latenciaMs: Math.max(0, Math.round(latenciaMs)),
      tipoFone,
    });
  }

  registrarTreinoConcluido(
    musicaId: string,
    percentualNoTom: number,
    modoDesafioAtivo: boolean
  ): {
    xpGanho: number;
    progresso: ProgressoDesafio;
    novasConquistas: string[];
  } {
    const atual = this.obterProgressoDesafio();
    if (!modoDesafioAtivo) {
      return { xpGanho: 0, progresso: atual, novasConquistas: [] };
    }

    const xpGanho = calcularXpTreino(percentualNoTom);
    const hoje = new Date().toISOString().slice(0, 10);
    const ontem = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);

    let ofensivaDias = atual.ofensivaDias;
    if (atual.ultimaAtividadeData === ontem) {
      ofensivaDias += 1;
    } else if (atual.ultimaAtividadeData !== hoje) {
      ofensivaDias = Math.max(1, atual.ofensivaDias);
    }

    const concluidas = atual.musicasConcluidasIds.includes(musicaId)
      ? atual.musicasConcluidasIds
      : [...atual.musicasConcluidasIds, musicaId];

    const parcial: ProgressoDesafio = {
      ...atual,
      xpTotal: atual.xpTotal + xpGanho,
      ofensivaDias,
      musicasConcluidasIds: concluidas,
      ultimaAtividadeData: hoje,
    };

    const conquistasAtualizadas = avaliarConquistasDesbloqueadas(
      parcial,
      percentualNoTom
    );
    const novasConquistas = conquistasAtualizadas.filter(
      (id) => !atual.conquistasIds.includes(id)
    );

    const salvo = this.salvarProgressoDesafio({
      ...parcial,
      conquistasIds: conquistasAtualizadas,
    });

    return { xpGanho, progresso: salvo, novasConquistas };
  }
}
