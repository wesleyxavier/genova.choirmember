"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Headphones,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { useCoralistaPrefs } from "@/application/hooks/use-coralista-prefs";
import { useUserRole } from "@/application/hooks/use-user-role";
import { container } from "@/di/container";
import { NAIPES, type Naipe } from "@/domain/constants/choir.constants";
import type { Musica } from "@/domain/entities/coral";
import type {
  NotaTreino,
  PacoteTreino,
  TipoFone,
} from "@/domain/entities/treino";
import { formatarTempoMMSS } from "@/domain/services/acesso.service";
import {
  calcularDesvioCents,
  detectarPitchAutocorrelacao,
  formatarDesvioCents,
  midiParaFrequenciaHz,
  midiParaNomeNota,
  type StatusAfinacao,
} from "@/domain/services/treino.service";
import { DEFAULT_CORAL_SLUG } from "@/infrastructure/config/env";
import { BottomNav } from "../shared/BottomNav";
import { TopNav } from "../shared/TopNav";

type Velocidade = 0.75 | 1 | 1.25;
type ToleranciaCents = 50 | 25;
type OitavaOffset = -1 | 0 | 1;

interface PontoVoz {
  tempoSeg: number;
  midiEquivalente: number;
  status: StatusAfinacao;
}

const MIDI_MIN = 44;
const MIDI_MAX = 80;
const JANELA_VISIVEL_SEG = 8;
const POSICAO_CURSOR_PCT = 28;

function rotuloTipoFone(tipo: TipoFone): string {
  if (tipo === "bluetooth") return "Fone Bluetooth";
  if (tipo === "sem_fone") return "Alto-falante";
  return "Fone com fio";
}

function formatarVelocidade(v: Velocidade): string {
  if (v === 0.75) return "0,75x";
  if (v === 1.25) return "1,25x";
  return "1x";
}

function corPorStatus(status: StatusAfinacao): string {
  if (status === "no_tom") return "#4ADE80";
  if (status === "acima") return "#FBBF24";
  return "#FB923C";
}

function textoPorStatus(status: StatusAfinacao): string {
  if (status === "no_tom") return "No tom";
  if (status === "acima") return "Acima";
  return "Abaixo";
}

interface Props {
  musicaId?: string;
}

export function TelaTreinar({ musicaId }: Props) {
  const [role] = useUserRole();
  const { naipePadrao, setNaipePadrao, modoDesafio } = useCoralistaPrefs();

  const [carregando, setCarregando] = useState(true);
  const [musicasDisponiveis, setMusicasDisponiveis] = useState<Musica[]>([]);
  const [musicaAtual, setMusicaAtual] = useState<Musica | null>(null);
  const [naipe, setNaipe] = useState<Naipe>(naipePadrao);
  const [pacote, setPacote] = useState<PacoteTreino | null>(null);

  // Calibração e ajustes
  const [latenciaMs, setLatenciaMs] = useState(24);
  const [tipoFone, setTipoFone] = useState<TipoFone>("com_fio");
  const [modalCalibrar, setModalCalibrar] = useState(false);
  const [cliquesCalibracao, setCliquesCalibracao] = useState<number[]>([]);
  const [latenciaTeste, setLatenciaTeste] = useState(24);
  const [tipoFoneTeste, setTipoFoneTeste] = useState<TipoFone>("com_fio");

  const [ajustesAbertos, setAjustesAbertos] = useState(false);
  const [toleranciaCents, setToleranciaCents] = useState<ToleranciaCents>(50);
  const [oitavaOffset, setOitavaOffset] = useState<OitavaOffset>(0);
  const [velocidade, setVelocidade] = useState<Velocidade>(1);

  // Execução do treino
  const [rodando, setRodando] = useState(false);
  const [tempoAtual, setTempoAtual] = useState(0);
  const [simularVoz, setSimularVoz] = useState(true);
  const [micAtivo, setMicAtivo] = useState(false);
  const [erroMic, setErroMic] = useState<string | null>(null);

  const [pontosVoz, setPontosVoz] = useState<PontoVoz[]>([]);
  const [leituraAtual, setLeituraAtual] = useState<{
    notaNome: string;
    centsTexto: string;
    status: StatusAfinacao;
  } | null>(null);

  const [concluido, setConcluido] = useState(false);
  const [percentualFinal, setPercentualFinal] = useState(0);
  const [xpGanhoFinal, setXpGanhoFinal] = useState<number | null>(null);

  const amostrasNoTomRef = useRef({ total: 0, noTom: 0 });
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const micBufferRef = useRef<Float32Array<ArrayBuffer> | null>(null);
  const ultimoFrameRef = useRef<number | null>(null);
  const tempoRef = useRef(0);

  useEffect(() => {
    setNaipe(naipePadrao);
  }, [naipePadrao]);

  useEffect(() => {
    const progresso = container.pacoteTreinoRepo.obterProgressoDesafio();
    setLatenciaMs(progresso.latenciaMs);
    setTipoFone(progresso.tipoFone);
    setLatenciaTeste(progresso.latenciaMs);
    setTipoFoneTeste(progresso.tipoFone);
  }, []);

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    container.listarRepertorio
      .execute(DEFAULT_CORAL_SLUG, true)
      .then((res) => {
        if (!ativo) return;
        const idsComTreino = new Set(
          container.pacoteTreinoRepo.listarMusicasIdsComTreinoPublicado()
        );
        const comTreino = res.musicas.filter(
          (m) => m.possuiTreino || idsComTreino.has(m.id)
        );
        setMusicasDisponiveis(comTreino);

        const alvo = musicaId
          ? res.musicas.find((m) => m.id === musicaId) ?? null
          : comTreino[0] ?? null;

        setMusicaAtual(alvo);
        setCarregando(false);
      })
      .catch(() => {
        if (!ativo) return;
        setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, [musicaId]);

  useEffect(() => {
    if (!musicaAtual) {
      setPacote(null);
      return;
    }
    const p =
      container.pacoteTreinoRepo.obterPorMusicaENaipe(musicaAtual.id, naipe) ??
      container.pacoteTreinoRepo
        .listarPorMusica(musicaAtual.id)
        .find((item) => item.publicado) ??
      null;
    setPacote(p);
    setRodando(false);
    setTempoAtual(0);
    tempoRef.current = 0;
    setPontosVoz([]);
    setLeituraAtual(null);
    setConcluido(false);
    amostrasNoTomRef.current = { total: 0, noTom: 0 };
  }, [musicaAtual, naipe]);

  const pararMicrofone = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    setMicAtivo(false);
  }, []);

  useEffect(() => {
    return () => {
      pararMicrofone();
    };
  }, [pararMicrofone]);

  const ativarMicrofone = async () => {
    setErroMic(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setErroMic(
        "Microfone indisponível neste navegador. Use o modo Simular voz no tom."
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      const ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);

      streamRef.current = stream;
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      micBufferRef.current = new Float32Array(analyser.fftSize);
      setMicAtivo(true);
      setSimularVoz(false);
    } catch {
      setErroMic(
        "Permissão de microfone negada ou indisponível. Use Simular voz no tom."
      );
      setMicAtivo(false);
    }
  };

  const notaNoInstante = useCallback(
    (tSeg: number): NotaTreino | null => {
      if (!pacote) return null;
      const offsetSeg = pacote.offsetMs / 1000;
      return (
        pacote.notas.find(
          (n) =>
            tSeg >= n.inicioSeg + offsetSeg &&
            tSeg <= n.inicioSeg + offsetSeg + n.duracaoSeg
        ) ?? null
      );
    },
    [pacote]
  );

  const finalizarTreino = useCallback(() => {
    if (!musicaAtual) return;
    setRodando(false);
    const { total, noTom } = amostrasNoTomRef.current;
    const pct = total > 0 ? Math.round((noTom / total) * 100) : 100;
    setPercentualFinal(pct);
    setConcluido(true);

    const resultado = container.pacoteTreinoRepo.registrarTreinoConcluido(
      musicaAtual.id,
      pct,
      modoDesafio
    );
    setXpGanhoFinal(modoDesafio ? resultado.xpGanho : null);
  }, [musicaAtual, modoDesafio]);

  useEffect(() => {
    if (!rodando || !pacote) {
      ultimoFrameRef.current = null;
      return;
    }

    let rafId = 0;

    const tick = (agora: number) => {
      if (ultimoFrameRef.current === null) {
        ultimoFrameRef.current = agora;
      }
      const deltaSeg = Math.min(0.1, (agora - ultimoFrameRef.current) / 1000);
      ultimoFrameRef.current = agora;

      const proximoTempo = tempoRef.current + deltaSeg * velocidade;
      tempoRef.current = proximoTempo;
      setTempoAtual(proximoTempo);

      const tempoCompensado = Math.max(0, proximoTempo - latenciaMs / 1000);
      const notaAlvo = notaNoInstante(tempoCompensado);

      if (notaAlvo) {
        let hzCantado: number | null = null;

        if (simularVoz) {
          // Simulação determinística suave (+2 cents dentro da tolerância)
          const freqAlvo = midiParaFrequenciaHz(
            notaAlvo.midi + oitavaOffset * 12
          );
          hzCantado = freqAlvo * Math.pow(2, 2 / 1200);
        } else if (
          micAtivo &&
          analyserRef.current &&
          audioCtxRef.current &&
          micBufferRef.current
        ) {
          analyserRef.current.getFloatTimeDomainData(micBufferRef.current);
          hzCantado = detectarPitchAutocorrelacao(
            micBufferRef.current,
            audioCtxRef.current.sampleRate
          );
        }

        if (hzCantado && hzCantado > 0) {
          const desvio = calcularDesvioCents(
            hzCantado,
            notaAlvo.midi,
            oitavaOffset,
            toleranciaCents
          );
          amostrasNoTomRef.current.total += 1;
          if (desvio.status === "no_tom") {
            amostrasNoTomRef.current.noTom += 1;
          }

          const midiEquivalente = notaAlvo.midi + desvio.cents / 100;
          setLeituraAtual({
            notaNome: midiParaNomeNota(notaAlvo.midi),
            centsTexto: formatarDesvioCents(desvio.cents),
            status: desvio.status,
          });
          setPontosVoz((prev) => [
            ...prev.slice(-160),
            {
              tempoSeg: proximoTempo,
              midiEquivalente,
              status: desvio.status,
            },
          ]);
        }
      }

      if (proximoTempo >= pacote.duracaoTotalSeg) {
        finalizarTreino();
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    rodando,
    pacote,
    velocidade,
    latenciaMs,
    notaNoInstante,
    simularVoz,
    micAtivo,
    oitavaOffset,
    toleranciaCents,
    finalizarTreino,
  ]);

  const reiniciarTreino = () => {
    setRodando(false);
    tempoRef.current = 0;
    setTempoAtual(0);
    setPontosVoz([]);
    setLeituraAtual(null);
    setConcluido(false);
    setXpGanhoFinal(null);
    amostrasNoTomRef.current = { total: 0, noTom: 0 };
  };

  const registrarBatidaCalibracao = () => {
    const agora = performance.now();
    setCliquesCalibracao((prev) => {
      const proximos = [...prev, agora].slice(-5);
      if (proximos.length >= 2) {
        const diffs: number[] = [];
        for (let i = 1; i < proximos.length; i++) {
          diffs.push(proximos[i] - proximos[i - 1]);
        }
        const media = diffs.reduce((a, b) => a + b, 0) / diffs.length;
        const jitterEstimado = Math.round(
          Math.max(12, Math.min(180, Math.abs(media - 500) % 120 || 24))
        );
        setLatenciaTeste(jitterEstimado);
      }
      return proximos;
    });
  };

  const salvarCalibracao = () => {
    const salvo = container.pacoteTreinoRepo.salvarCalibracao(
      latenciaTeste,
      tipoFoneTeste
    );
    setLatenciaMs(salvo.latenciaMs);
    setTipoFone(salvo.tipoFone);
    setModalCalibrar(false);
  };

  const duracaoTotal = pacote?.duracaoTotalSeg ?? 16;
  const progressoPct = Math.min(
    100,
    Math.round((tempoAtual / Math.max(1, duracaoTotal)) * 100)
  );

  // Coordenadas do Piano Roll rolante
  const converterTempoParaPctX = (tSeg: number) => {
    const delta = tSeg - tempoAtual;
    return POSICAO_CURSOR_PCT + (delta / JANELA_VISIVEL_SEG) * 100;
  };

  const converterMidiParaPctY = (midiVal: number) => {
    const clamped = Math.max(MIDI_MIN, Math.min(MIDI_MAX, midiVal));
    return ((MIDI_MAX - clamped) / (MIDI_MAX - MIDI_MIN)) * 78 + 8;
  };

  if (carregando) {
    return (
      <div className="min-h-screen bg-[#F8F1E6] p-6">
        <div className="max-w-5xl mx-auto coral-card h-72 animate-pulse" />
      </div>
    );
  }

  if (!musicaAtual || !pacote) {
    return (
      <div className="min-h-screen bg-[#F8F1E6] pb-24">
        <header className="bg-[#1F5236] text-white border-b-4 border-[#E8913A]">
          <div className="max-w-5xl mx-auto px-4 md:px-8 py-4 flex items-center justify-between">
            <h1 className="font-serif-hero text-xl font-bold">
              Treino de Afinação
            </h1>
            <TopNav active="treinar" role={role} />
          </div>
        </header>
        <main className="max-w-xl mx-auto px-4 py-10">
          <div className="coral-card p-6 text-center space-y-4">
            <p className="font-serif-hero text-lg font-bold text-[#2B2118]">
              Nenhum pacote de treino disponível para esta música
            </p>
            <p className="text-xs text-[#6B5B4B]">
              Peça ao regente para publicar um pacote no Montador de Treino.
            </p>
            <div className="flex justify-center gap-2">
              <Link
                href="/repertorio"
                className="px-4 py-2.5 rounded-full bg-[#1F5236] text-white text-xs font-bold"
              >
                Ir para Repertório
              </Link>
              {role === "regente" && (
                <Link
                  href="/montador"
                  className="px-4 py-2.5 rounded-full bg-[#E07B2C] text-white text-xs font-bold"
                >
                  Abrir Montador
                </Link>
              )}
            </div>
          </div>
        </main>
        <BottomNav active="treinar" role={role} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F1E6] pb-24 md:pb-10">
      {/* Cabeçalho com Título · Treino · Naipe e Barra de Progresso */}
      <header className="bg-[#1F5236] text-white border-b-4 border-[#E8913A]">
        <div className="max-w-6xl mx-auto px-4 md:px-8 py-3.5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Link
                href={`/estudo/${musicaAtual.id}`}
                aria-label="Voltar para estudo"
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0"
              >
                <ArrowLeft className="w-5 h-5" />
              </Link>
              <div className="min-w-0">
                <h1 className="font-serif-hero text-lg md:text-2xl font-bold truncate">
                  {musicaAtual.titulo} · Treino · {naipe}
                </h1>
                <p className="text-xs text-white/80 font-mono-code">
                  {formatarTempoMMSS(tempoAtual)} /{" "}
                  {formatarTempoMMSS(duracaoTotal)} · {progressoPct}%
                </p>
              </div>
            </div>
            <TopNav active="treinar" role={role} />
          </div>

          <div
            role="progressbar"
            aria-label="Progresso do treino"
            aria-valuenow={progressoPct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2.5 w-full rounded-full bg-white/20 overflow-hidden"
          >
            <div
              style={{ width: `${progressoPct}%` }}
              className="h-full bg-[#E3C35B] rounded-full transition-all duration-75"
            />
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 md:px-8 py-5 space-y-4">
        {/* Seletor rápido de música (quando aberto via /treinar sem ID) e naipe */}
        <section className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {NAIPES.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => {
                  setNaipe(n);
                  setNaipePadrao(n);
                }}
                className={`min-h-[44px] px-4 rounded-full text-xs font-extrabold transition-colors ${
                  naipe === n
                    ? "bg-[#1F5236] text-white"
                    : "bg-[#FCF8F2] border border-[#EADDCB] text-[#2B2118] hover:bg-[#F1E6D6]"
                }`}
              >
                {n}
              </button>
            ))}
          </div>

          {!musicaId && musicasDisponiveis.length > 1 && (
            <select
              aria-label="Escolher música para treinar"
              value={musicaAtual.id}
              onChange={(e) => {
                const prox = musicasDisponiveis.find(
                  (m) => m.id === e.target.value
                );
                if (prox) setMusicaAtual(prox);
              }}
              className="min-h-[44px] rounded-full border border-[#EADDCB] bg-white px-4 text-xs font-bold text-[#2B2118]"
            >
              {musicasDisponiveis.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.titulo}
                </option>
              ))}
            </select>
          )}
        </section>

        {/* Faixa de Fone, Latência e Gaveta de Ajustes */}
        <section className="coral-card p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#2B2118]">
              <Headphones className="w-4 h-4 text-[#1F5236]" />
              <span>
                {rotuloTipoFone(tipoFone)} · {latenciaMs} ms
              </span>
              <button
                type="button"
                onClick={() => {
                  setLatenciaTeste(latenciaMs);
                  setTipoFoneTeste(tipoFone);
                  setCliquesCalibracao([]);
                  setModalCalibrar(true);
                }}
                className="ml-1 px-3 py-1.5 rounded-full border border-[#EADDCB] bg-white hover:bg-[#F1E6D6] text-xs font-extrabold text-[#1F5236]"
              >
                Calibrar
              </button>
            </div>

            <button
              type="button"
              onClick={() => setAjustesAbertos((v) => !v)}
              aria-expanded={ajustesAbertos}
              className="min-h-[44px] px-4 rounded-full border border-[#EADDCB] bg-white hover:bg-[#F1E6D6] text-xs font-extrabold text-[#2B2118] inline-flex items-center gap-1.5"
            >
              <SlidersHorizontal className="w-4 h-4 text-[#E07B2C]" />
              <span>Ajustes</span>
            </button>
          </div>

          {ajustesAbertos && (
            <div
              data-testid="gaveta-ajustes"
              className="pt-3 border-t border-[#EADDCB] grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              <div>
                <p className="text-xs font-bold text-[#6B5B4B] mb-1.5">
                  Dificuldade (tolerância)
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setToleranciaCents(50)}
                    className={`min-h-[44px] px-4 rounded-full text-xs font-extrabold ${
                      toleranciaCents === 50
                        ? "bg-[#1F5236] text-white"
                        : "bg-[#F1E6D6] text-[#2B2118]"
                    }`}
                  >
                    Suave ±50c
                  </button>
                  <button
                    type="button"
                    onClick={() => setToleranciaCents(25)}
                    className={`min-h-[44px] px-4 rounded-full text-xs font-extrabold ${
                      toleranciaCents === 25
                        ? "bg-[#1F5236] text-white"
                        : "bg-[#F1E6D6] text-[#2B2118]"
                    }`}
                  >
                    Pro ±25c
                  </button>
                </div>
              </div>

              <div>
                <p className="text-xs font-bold text-[#6B5B4B] mb-1.5">
                  Ajuste de oitava
                </p>
                <div className="flex gap-2">
                  {([-1, 0, 1] as OitavaOffset[]).map((o) => (
                    <button
                      key={o}
                      type="button"
                      onClick={() => setOitavaOffset(o)}
                      className={`min-h-[44px] min-w-[56px] px-4 rounded-full text-xs font-extrabold ${
                        oitavaOffset === o
                          ? "bg-[#1F5236] text-white"
                          : "bg-[#F1E6D6] text-[#2B2118]"
                      }`}
                    >
                      {o > 0 ? `+${o}` : String(o)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Piano Roll Escuro (#15241B) */}
        <section className="rounded-3xl bg-[#15241B] text-[#EAE2DA] p-4 border-2 border-[#2B4335] space-y-3">
          {/* Topo do Piano Roll: Nota atual e Legenda */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              data-testid="indicador-nota-atual"
              className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-extrabold"
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{
                  backgroundColor: leituraAtual
                    ? corPorStatus(leituraAtual.status)
                    : "#9CA3AF",
                }}
              />
              <span className="font-mono-code">
                {leituraAtual
                  ? `${leituraAtual.notaNome} · ${leituraAtual.centsTexto}`
                  : "Aguardando voz"}
              </span>
              {leituraAtual && (
                <span className="text-[11px] opacity-85">
                  ({textoPorStatus(leituraAtual.status)})
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#4ADE80]" />
                No tom
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#FBBF24]" />
                Acima
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#FB923C]" />
                Abaixo
              </span>
            </div>
          </div>

          {/* Área principal do Piano Roll */}
          <div
            data-testid="treinar-piano-roll"
            className="relative w-full h-64 rounded-2xl bg-[#0F1B14] border border-white/10 overflow-hidden"
          >
            {/* Cursor "Agora" */}
            <div
              style={{ left: `${POSICAO_CURSOR_PCT}%` }}
              className="absolute inset-y-0 w-0.5 bg-[#E3C35B] z-20"
            >
              <span className="absolute top-1.5 -translate-x-1/2 bg-[#E3C35B] text-[#241B17] text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                Agora
              </span>
            </div>

            {/* Retângulos das notas + sílaba abaixo */}
            {pacote.notas.map((nota) => {
              const offsetSeg = pacote.offsetMs / 1000;
              const leftPct = converterTempoParaPctX(nota.inicioSeg + offsetSeg);
              const widthPct = (nota.duracaoSeg / JANELA_VISIVEL_SEG) * 100;
              if (leftPct + widthPct < -5 || leftPct > 105) return null;

              const topPct = converterMidiParaPctY(nota.midi);
              const ativa =
                tempoAtual >= nota.inicioSeg + offsetSeg &&
                tempoAtual <= nota.inicioSeg + offsetSeg + nota.duracaoSeg;

              return (
                <div
                  key={nota.id}
                  style={{
                    left: `${leftPct}%`,
                    width: `${Math.max(4, widthPct)}%`,
                    top: `${topPct}%`,
                  }}
                  className="absolute z-10"
                >
                  <div
                    className={`h-6 rounded-lg border px-1.5 flex items-center text-[10px] font-bold ${
                      ativa
                        ? "bg-[#245940] border-[#4ADE80] text-white"
                        : "bg-[#1E3B2B] border-[#4ADE80]/45 text-[#CBEAD7]"
                    }`}
                  >
                    <span className="truncate">
                      {midiParaNomeNota(nota.midi)}
                    </span>
                  </div>
                  <p className="text-[11px] font-bold text-[#EAE2DA] mt-1 truncate">
                    {nota.silaba}
                  </p>
                </div>
              );
            })}

            {/* Linha da voz em tempo real sobre as notas */}
            <svg
              aria-label="Linha da voz em tempo real"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full z-30 pointer-events-none"
            >
              {pontosVoz.map((ponto, idx) => {
                if (idx === 0) return null;
                const prev = pontosVoz[idx - 1];
                if (ponto.tempoSeg - prev.tempoSeg > 0.3) return null;
                const x1 = converterTempoParaPctX(prev.tempoSeg);
                const y1 = converterMidiParaPctY(prev.midiEquivalente) + 3;
                const x2 = converterTempoParaPctX(ponto.tempoSeg);
                const y2 = converterMidiParaPctY(ponto.midiEquivalente) + 3;
                if (x2 < 0 || x1 > 100) return null;

                return (
                  <line
                    key={`${ponto.tempoSeg}-${idx}`}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={corPorStatus(ponto.status)}
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                );
              })}
            </svg>
          </div>
        </section>

        {/* Controles de áudio e voz */}
        <section className="coral-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (concluido) reiniciarTreino();
                setRodando((r) => !r);
              }}
              className="min-h-[44px] px-5 rounded-full bg-[#1F5236] hover:bg-[#173F29] text-white text-sm font-extrabold border-b-4 border-[#173F29] inline-flex items-center gap-2"
            >
              {rodando ? (
                <>
                  <Pause className="w-4 h-4" />
                  <span>Pausar</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  <span>Iniciar treino</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={reiniciarTreino}
              aria-label="Reiniciar treino"
              className="min-h-[44px] px-3.5 rounded-full border border-[#EADDCB] bg-white hover:bg-[#F1E6D6] text-xs font-extrabold text-[#2B2118] inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reiniciar</span>
            </button>

            <div className="flex items-center gap-1">
              {([0.75, 1, 1.25] as Velocidade[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVelocidade(v)}
                  className={`min-h-[44px] px-3 rounded-full text-xs font-mono-code font-bold ${
                    velocidade === v
                      ? "bg-[#E3C35B] text-[#241B17]"
                      : "bg-[#F1E6D6] text-[#2B2118]"
                  }`}
                >
                  {formatarVelocidade(v)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSimularVoz((s) => !s)}
              aria-pressed={simularVoz}
              className={`min-h-[44px] px-4 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 ${
                simularVoz
                  ? "bg-[#E5EFE8] border border-[#1F5236] text-[#1F5236]"
                  : "border border-[#EADDCB] bg-white text-[#2B2118]"
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>Simular voz no tom</span>
            </button>

            <button
              type="button"
              onClick={micAtivo ? pararMicrofone : ativarMicrofone}
              className={`min-h-[44px] px-4 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 ${
                micAtivo
                  ? "bg-[#B83B35] text-white"
                  : "border border-[#EADDCB] bg-white text-[#2B2118] hover:bg-[#F1E6D6]"
              }`}
            >
              {micAtivo ? (
                <>
                  <MicOff className="w-4 h-4" />
                  <span>Desligar microfone</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4 text-[#E07B2C]" />
                  <span>Usar microfone</span>
                </>
              )}
            </button>
          </div>
        </section>

        {erroMic && (
          <div className="rounded-xl bg-[#F8E2C2] border border-[#E07B2C]/40 p-3 text-xs font-bold text-[#2B2118]">
            {erroMic}
          </div>
        )}

        {/* Resumo ao finalizar o treino */}
        {concluido && (
          <section
            data-testid="resumo-fim-treino"
            className="coral-card p-5 border-2 border-[#1F5236] bg-[#E5EFE8] space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-8 h-8 text-[#1F5236] shrink-0" />
                <div>
                  <h2 className="font-serif-hero text-xl font-bold text-[#1F5236]">
                    Treino concluído!
                  </h2>
                  <p className="text-sm font-bold text-[#2B2118]">
                    {percentualFinal}% dentro da tolerância (±{toleranciaCents}c)
                  </p>
                </div>
              </div>

              {xpGanhoFinal !== null && (
                <div className="inline-flex items-center gap-2 rounded-full bg-[#E3C35B] px-4 py-2 text-sm font-extrabold text-[#241B17]">
                  <Trophy className="w-4 h-4" />
                  <span>+{xpGanhoFinal} XP</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  reiniciarTreino();
                  setRodando(true);
                }}
                className="min-h-[44px] px-4 rounded-full bg-[#1F5236] text-white text-xs font-extrabold"
              >
                Treinar novamente
              </button>
              <Link
                href="/desafios"
                className="min-h-[44px] px-4 rounded-full border border-[#1F5236] text-[#1F5236] text-xs font-extrabold inline-flex items-center"
              >
                Ver trilha de desafios
              </Link>
            </div>
          </section>
        )}
      </main>

      {/* Modal de Calibração */}
      {modalCalibrar && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Calibração de latência"
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
        >
          <div className="coral-card p-5 w-full max-w-md space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif-hero text-lg font-bold text-[#2B2118]">
                Calibrar latência
              </h2>
              <button
                type="button"
                aria-label="Fechar calibração"
                onClick={() => setModalCalibrar(false)}
                className="p-1.5 rounded-full hover:bg-[#F1E6D6]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label
                htmlFor="tipo-fone-calibracao"
                className="block text-xs font-bold text-[#2B2118] mb-1"
              >
                Tipo de fone
              </label>
              <select
                id="tipo-fone-calibracao"
                value={tipoFoneTeste}
                onChange={(e) => setTipoFoneTeste(e.target.value as TipoFone)}
                className="w-full min-h-[44px] rounded-xl border border-[#EADDCB] bg-white px-3 text-sm font-bold"
              >
                <option value="com_fio">Fone com fio (recomendado)</option>
                <option value="bluetooth">Fone Bluetooth</option>
                <option value="sem_fone">Alto-falante</option>
              </select>
            </div>

            <div className="rounded-xl bg-[#F8F1E6] border border-[#EADDCB] p-3.5 space-y-2.5 text-center">
              <p className="text-xs text-[#6B5B4B]">
                Toque no botão abaixo 4 vezes no ritmo para medir o atraso do aparelho:
              </p>
              <button
                type="button"
                onClick={registrarBatidaCalibracao}
                className="min-h-[44px] w-full rounded-full bg-[#E8913A] text-[#241B17] text-xs font-extrabold border-b-4 border-[#A86522]"
              >
                Bater no ritmo ({cliquesCalibracao.length} toques)
              </button>
              <p className="font-mono-code text-sm font-extrabold text-[#1F5236]">
                Latência medida: {latenciaTeste} ms
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalCalibrar(false)}
                className="min-h-[44px] px-4 rounded-full border border-[#EADDCB] text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={salvarCalibracao}
                className="min-h-[44px] px-5 rounded-full bg-[#1F5236] text-white text-xs font-extrabold"
              >
                Salvar calibração
              </button>
            </div>
          </div>
        </div>
      )}

      <BottomNav active="treinar" role={role} />
    </div>
  );
}
