"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileCode2,
  GitCompare,
  Music,
  Pause,
  Play,
  Plus,
  Rocket,
  ShieldCheck,
  Trash2,
  Wand2,
} from "lucide-react";
import { useUserRole } from "@/application/hooks/use-user-role";
import { container } from "@/di/container";
import { NAIPES, type Naipe } from "@/domain/constants/choir.constants";
import type { Musica } from "@/domain/entities/coral";
import type { NotaTreino, PacoteTreino } from "@/domain/entities/treino";
import {
  compararComPartituraOficial,
  gerarNotasMapeamentoMp3,
  midiParaFrequenciaHz,
  midiParaNomeNota,
  parsearPartituraImportada,
  validarPacoteTreino,
  type ResultadoComparacaoPartitura,
  type ResultadoValidacaoPacote,
} from "@/domain/services/treino.service";
import { DEFAULT_CORAL_SLUG } from "@/infrastructure/config/env";
import { BottomNav } from "../shared/BottomNav";
import { TopNav } from "../shared/TopNav";

const MIDI_MIN = 44;
const MIDI_MAX = 80;

export function TelaMontador() {
  const [role] = useUserRole();
  const [musicas, setMusicas] = useState<Musica[]>([]);
  const [musicaId, setMusicaId] = useState<string>("");
  const [naipe, setNaipe] = useState<Naipe>("Soprano");

  const [notas, setNotas] = useState<NotaTreino[]>([]);
  const [notasOficiais, setNotasOficiais] = useState<NotaTreino[] | undefined>(
    undefined
  );
  const [offsetMs, setOffsetMs] = useState<number>(0);
  const [duracaoTotalSeg, setDuracaoTotalSeg] = useState<number>(16);
  const [precisaRevisao, setPrecisaRevisao] = useState<boolean>(false);
  const [publicado, setPublicado] = useState<boolean>(false);

  const [notaSelId, setNotaSelId] = useState<string | null>(null);
  const [validacao, setValidacao] = useState<ResultadoValidacaoPacote | null>(
    null
  );
  const [comparacao, setComparacao] =
    useState<ResultadoComparacaoPartitura | null>(null);
  const [erroImportacao, setErroImportacao] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [tocandoGuia, setTocandoGuia] = useState(false);
  const [cursorSeg, setCursorSeg] = useState(0);
  const timerRef = useRef<number | null>(null);

  const mostrarToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  }, []);

  const carregarPacote = useCallback((mId: string, np: Naipe) => {
    const existente = container.pacoteTreinoRepo.obterPorMusicaENaipe(mId, np);
    if (existente) {
      setNotas(existente.notas);
      setNotasOficiais(existente.notasOficiais);
      setOffsetMs(existente.offsetMs);
      setDuracaoTotalSeg(existente.duracaoTotalSeg);
      setPrecisaRevisao(existente.precisaRevisao);
      setPublicado(existente.publicado);
      setNotaSelId(existente.notas[0]?.id ?? null);
    } else {
      const iniciais = gerarNotasMapeamentoMp3(16, np).map((n) => ({
        ...n,
        origem: "manual" as const,
      }));
      setNotas(iniciais);
      setNotasOficiais(undefined);
      setOffsetMs(0);
      setDuracaoTotalSeg(16);
      setPrecisaRevisao(false);
      setPublicado(false);
      setNotaSelId(iniciais[0]?.id ?? null);
    }
    setValidacao(null);
    setComparacao(null);
    setErroImportacao(null);
  }, []);

  useEffect(() => {
    container.listarRepertorio
      .execute(DEFAULT_CORAL_SLUG, false)
      .then((res) => {
        setMusicas(res.musicas);
        let inicialId = res.musicas[0]?.id ?? "";
        if (typeof window !== "undefined") {
          const param = new URLSearchParams(window.location.search).get("musica");
          if (param && res.musicas.some((m) => m.id === param)) {
            inicialId = param;
          }
        }
        setMusicaId(inicialId);
        if (inicialId) {
          carregarPacote(inicialId, "Soprano");
        }
      });
  }, [carregarPacote]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const handleTrocarMusica = (novoId: string) => {
    setMusicaId(novoId);
    carregarPacote(novoId, naipe);
  };

  const handleTrocarNaipe = (novoNaipe: Naipe) => {
    setNaipe(novoNaipe);
    if (musicaId) carregarPacote(musicaId, novoNaipe);
  };

  const notaSelecionada = useMemo(
    () => notas.find((n) => n.id === notaSelId) ?? null,
    [notas, notaSelId]
  );

  const atualizarNota = (id: string, patch: Partial<NotaTreino>) => {
    setNotas((prev) =>
      prev.map((n) => (n.id === id ? { ...n, ...patch } : n))
    );
    setValidacao(null);
  };

  const handleAdicionarNota = () => {
    const ordenadas = [...notas].sort((a, b) => a.inicioSeg - b.inicioSeg);
    const ultima = ordenadas[ordenadas.length - 1];
    const novoInicio = ultima
      ? Number((ultima.inicioSeg + ultima.duracaoSeg + 0.2).toFixed(2))
      : 0.5;
    const nova: NotaTreino = {
      id: `nota-${Date.now()}`,
      inicioSeg: Math.min(novoInicio, Math.max(0.5, duracaoTotalSeg - 1)),
      duracaoSeg: 0.8,
      midi: ultima?.midi ?? 67,
      silaba: "lá",
      origem: "manual",
    };
    setNotas((prev) => [...prev, nova]);
    setNotaSelId(nova.id);
    setValidacao(null);
  };

  const handleRemoverNota = (id: string) => {
    setNotas((prev) => {
      const restantes = prev.filter((n) => n.id !== id);
      setNotaSelId(restantes[0]?.id ?? null);
      return restantes;
    });
    setValidacao(null);
  };

  const handleImportarPartitura = async (file: File | undefined) => {
    if (!file) return;
    setErroImportacao(null);
    try {
      const texto = await file.text();
      const importadas = parsearPartituraImportada(texto);
      const maxFim = Math.max(
        16,
        ...importadas.map((n) => Math.ceil(n.inicioSeg + n.duracaoSeg + 1))
      );
      setNotas(importadas);
      setNotasOficiais(importadas.map((n) => ({ ...n })));
      setDuracaoTotalSeg(maxFim);
      setPrecisaRevisao(false);
      setNotaSelId(importadas[0]?.id ?? null);
      setValidacao(null);
      setComparacao(null);
      mostrarToast(`${importadas.length} notas importadas da partitura`);
    } catch (err) {
      setErroImportacao(
        err instanceof Error ? err.message : "Erro ao importar partitura."
      );
    }
  };

  const handleMapearMp3 = () => {
    setErroImportacao(null);
    const extraidas = gerarNotasMapeamentoMp3(duracaoTotalSeg, naipe);
    setNotas(extraidas);
    setPrecisaRevisao(true);
    setNotaSelId(extraidas[0]?.id ?? null);
    setValidacao(null);
    setComparacao(null);
    mostrarToast("MP3 mapeado — marcado como precisa de revisão");
  };

  const handleCompararOficial = () => {
    const referencia =
      notasOficiais && notasOficiais.length > 0
        ? notasOficiais
        : notas.map((n) => ({ ...n, origem: "partitura" as const }));
    const res = compararComPartituraOficial(notas, referencia);
    setComparacao(res);
  };

  const handleValidar = (): ResultadoValidacaoPacote => {
    const res = validarPacoteTreino(notas, duracaoTotalSeg);
    setValidacao(res);
    return res;
  };

  const handlePublicar = async () => {
    if (!musicaId) return;
    const res = handleValidar();
    if (!res.valido) {
      mostrarToast("Corrija os erros de validação antes de publicar");
      return;
    }

    const pacote: PacoteTreino = {
      id: `pac-${musicaId}-${naipe.toLowerCase()}`,
      musicaId,
      naipe,
      offsetMs,
      duracaoTotalSeg,
      precisaRevisao,
      publicado: true,
      notas,
      notasOficiais,
      atualizadoEm: new Date().toISOString(),
    };

    container.pacoteTreinoRepo.salvarPacote(pacote);
    await container.musicaRepo.atualizarPossuiTreino(musicaId, true);
    setPublicado(true);
    mostrarToast("Treino publicado para o coral");
  };

  const alternarPreviewGuia = () => {
    if (tocandoGuia) {
      if (timerRef.current) window.clearInterval(timerRef.current);
      setTocandoGuia(false);
      return;
    }
    setTocandoGuia(true);
    setCursorSeg(0);
    const inicio = performance.now();
    timerRef.current = window.setInterval(() => {
      const decorrido = (performance.now() - inicio) / 1000;
      if (decorrido >= duracaoTotalSeg) {
        if (timerRef.current) window.clearInterval(timerRef.current);
        setTocandoGuia(false);
        setCursorSeg(0);
      } else {
        setCursorSeg(decorrido);
      }
    }, 50);
  };

  // Waveform determinístico decorativo para o fundo do Piano Roll
  const barrasOnda = useMemo(() => {
    return Array.from({ length: 64 }, (_, i) => {
      const amp = 22 + Math.round(Math.abs(Math.sin(i * 0.55) * 48));
      return amp;
    });
  }, []);

  return (
    <div className="min-h-screen bg-[#F8F1E6] pb-24 md:pb-10">
      <header className="bg-[#1F5236] text-white border-b-4 border-[#E8913A]">
        <div className="max-w-6xl mx-auto px-4 md:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/gerenciar"
              aria-label="Voltar para Gerenciar"
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="min-w-0">
              <h1 className="font-serif-hero text-xl md:text-2xl font-bold truncate">
                Montador de Treino
              </h1>
              <p className="text-xs text-white/80 truncate">
                Sincronize partitura, MP3 e Piano Roll por naipe
              </p>
            </div>
          </div>
          <TopNav active="gerenciar" role={role} />
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 md:px-8 py-6 space-y-5">
        {/* Seleção de Música, Naipe e Ações de Importação */}
        <section className="coral-card p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
            <div>
              <label
                htmlFor="montador-musica"
                className="block text-xs font-bold text-[#2B2118] mb-1"
              >
                Música
              </label>
              <select
                id="montador-musica"
                value={musicaId}
                onChange={(e) => handleTrocarMusica(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#EADDCB] bg-white px-3 py-2 text-sm font-bold text-[#2B2118]"
              >
                {musicas.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.titulo}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <p className="text-xs font-bold text-[#2B2118] mb-1">Naipe</p>
              <div className="flex flex-wrap gap-1.5">
                {NAIPES.map((n) => {
                  const ativo = naipe === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => handleTrocarNaipe(n)}
                      className={`min-h-[44px] px-4 rounded-full text-xs font-extrabold transition-colors ${
                        ativo
                          ? "bg-[#1F5236] text-white"
                          : "bg-[#F1E6D6] text-[#2B2118] hover:bg-[#EADDCB]"
                      }`}
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EADDCB]">
            <label className="min-h-[44px] px-4 rounded-full border border-[#EADDCB] bg-white hover:bg-[#F1E6D6] text-xs font-extrabold text-[#2B2118] inline-flex items-center gap-2 cursor-pointer">
              <FileCode2 className="w-4 h-4 text-[#1F5236]" />
              <span>Importar partitura (JSON/MusicXML)</span>
              <input
                type="file"
                accept=".json,.xml,.musicxml,application/json,text/xml"
                className="hidden"
                onChange={(e) => handleImportarPartitura(e.target.files?.[0])}
              />
            </label>

            <button
              type="button"
              onClick={handleMapearMp3}
              className="min-h-[44px] px-4 rounded-full bg-[#F8E2C2] hover:brightness-95 text-xs font-extrabold text-[#2B2118] inline-flex items-center gap-2"
            >
              <Wand2 className="w-4 h-4 text-[#E07B2C]" />
              <span>Mapear MP3 (voz e ritmo)</span>
            </button>

            <button
              type="button"
              onClick={handleCompararOficial}
              className="min-h-[44px] px-4 rounded-full border border-[#EADDCB] bg-white hover:bg-[#F1E6D6] text-xs font-extrabold text-[#2B2118] inline-flex items-center gap-2"
            >
              <GitCompare className="w-4 h-4 text-[#1F5236]" />
              <span>Comparar com partitura oficial</span>
            </button>

            <button
              type="button"
              onClick={alternarPreviewGuia}
              className="min-h-[44px] px-4 rounded-full border border-[#EADDCB] bg-white hover:bg-[#F1E6D6] text-xs font-extrabold text-[#2B2118] inline-flex items-center gap-2"
            >
              {tocandoGuia ? (
                <>
                  <Pause className="w-4 h-4 text-[#B83B35]" />
                  <span>Parar guia</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 text-[#1F5236]" />
                  <span>Ouvir guia</span>
                </>
              )}
            </button>

            {precisaRevisao && (
              <span className="ml-auto inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F8E2C2] text-[#2B2118] text-xs font-bold">
                <AlertTriangle className="w-3.5 h-3.5 text-[#E07B2C]" />
                Precisa de revisão
              </span>
            )}
            {publicado && !precisaRevisao && (
              <span className="ml-auto inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#E5EFE8] text-[#1F5236] text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Publicado
              </span>
            )}
          </div>

          {erroImportacao && (
            <div className="rounded-xl bg-[#B83B35]/10 border border-[#B83B35]/30 p-3 text-xs font-bold text-[#B83B35]">
              {erroImportacao}
            </div>
          )}

          {comparacao && (
            <div
              data-testid="resultado-comparacao"
              className="rounded-xl border border-[#EADDCB] bg-[#F8F1E6] p-3 space-y-2"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold text-[#2B2118]">
                  Comparação com partitura oficial
                </p>
                <span className="px-2.5 py-0.5 rounded-full bg-[#1F5236] text-white text-xs font-extrabold">
                  Aderência: {comparacao.aderenciaPercentual}%
                </span>
              </div>
              {comparacao.divergencias.length === 0 ? (
                <p className="text-xs text-[#1F5236] font-semibold">
                  100% aderente à partitura oficial.
                </p>
              ) : (
                <ul className="space-y-1 text-xs text-[#6B5B4B]">
                  {comparacao.divergencias.map((d) => (
                    <li key={`${d.indice}-${d.inicioSeg}`}>• {d.motivo}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        {/* Piano Roll sobre Forma de Onda */}
        <section className="coral-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif-hero text-lg font-bold text-[#2B2118]">
                Piano Roll sobre forma de onda
              </h2>
              <p className="text-xs text-[#6B5B4B]">
                Clique em uma nota para editar início, duração, altura MIDI e sílaba.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAdicionarNota}
              className="min-h-[44px] px-4 rounded-full bg-[#E07B2C] text-white text-xs font-extrabold inline-flex items-center gap-1.5 hover:brightness-95"
            >
              <Plus className="w-4 h-4" />
              Adicionar nota
            </button>
          </div>

          <div
            data-testid="montador-piano-roll"
            className="relative w-full h-64 rounded-2xl bg-[#15241B] border-2 border-[#2E4638] overflow-x-auto overflow-y-hidden select-none"
          >
            <div className="relative h-full min-w-[680px]">
              {/* Forma de onda de fundo */}
              <div
                aria-hidden="true"
                className="absolute inset-0 flex items-center justify-between px-3 opacity-20 pointer-events-none"
              >
                {barrasOnda.map((h, idx) => (
                  <div
                    key={idx}
                    style={{ height: `${h}%` }}
                    className="w-1 rounded-full bg-[#8FE0B2]"
                  />
                ))}
              </div>

              {/* Linhas de grade horizontal */}
              {[72, 67, 60, 55, 48].map((midiRef) => {
                const topPct =
                  ((MIDI_MAX - midiRef) / (MIDI_MAX - MIDI_MIN)) * 84 + 6;
                return (
                  <div
                    key={midiRef}
                    style={{ top: `${topPct}%` }}
                    className="absolute inset-x-0 border-t border-white/10 pointer-events-none"
                  >
                    <span className="text-[10px] font-mono-code text-white/45 px-2">
                      {midiParaNomeNota(midiRef)}
                    </span>
                  </div>
                );
              })}

              {/* Retângulos das notas */}
              {notas.map((nota) => {
                const leftPct = Math.max(
                  0,
                  (nota.inicioSeg / Math.max(1, duracaoTotalSeg)) * 100
                );
                const widthPct = Math.max(
                  3,
                  (nota.duracaoSeg / Math.max(1, duracaoTotalSeg)) * 100
                );
                const clampedMidi = Math.max(
                  MIDI_MIN,
                  Math.min(MIDI_MAX, nota.midi)
                );
                const topPct =
                  ((MIDI_MAX - clampedMidi) / (MIDI_MAX - MIDI_MIN)) * 78 + 8;
                const selecionada = nota.id === notaSelId;

                return (
                  <button
                    key={nota.id}
                    type="button"
                    data-testid={`nota-roll-${nota.id}`}
                    onClick={() => setNotaSelId(nota.id)}
                    style={{
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                      top: `${topPct}%`,
                    }}
                    className={`absolute h-7 rounded-lg px-1.5 flex items-center justify-between text-[11px] font-bold transition-all ${
                      selecionada
                        ? "bg-[#E3C35B] text-[#241B17] ring-2 ring-white z-10"
                        : nota.origem === "audio"
                          ? "bg-[#D98C5F] text-[#241B17] hover:brightness-105"
                          : "bg-[#45B87A] text-[#0F3823] hover:brightness-105"
                    }`}
                    title={`${nota.silaba} (${midiParaNomeNota(nota.midi)})`}
                  >
                    <span className="truncate">{nota.silaba || "?"}</span>
                    <span className="text-[9px] opacity-75 ml-1 hidden sm:inline">
                      {midiParaNomeNota(nota.midi)}
                    </span>
                  </button>
                );
              })}

              {/* Cursor de reprodução */}
              {tocandoGuia && (
                <div
                  style={{
                    left: `${(cursorSeg / Math.max(1, duracaoTotalSeg)) * 100}%`,
                  }}
                  className="absolute inset-y-0 w-0.5 bg-[#E3C35B] z-20 pointer-events-none"
                />
              )}
            </div>
          </div>
        </section>

        {/* Editor da Nota Selecionada + Configurações Globais */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-7 coral-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-serif-hero text-base font-bold text-[#2B2118]">
                Nota selecionada
              </h3>
              {notaSelecionada && (
                <button
                  type="button"
                  onClick={() => handleRemoverNota(notaSelecionada.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#B83B35]/40 text-xs font-bold text-[#B83B35] hover:bg-[#B83B35]/10"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remover nota
                </button>
              )}
            </div>

            {!notaSelecionada ? (
              <p className="text-xs text-[#6B5B4B]">
                Selecione uma nota no Piano Roll para editar.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label
                    htmlFor="nota-inicio"
                    className="block text-xs font-bold text-[#2B2118] mb-1"
                  >
                    Início (s)
                  </label>
                  <input
                    id="nota-inicio"
                    type="number"
                    step="0.1"
                    min="0"
                    value={notaSelecionada.inicioSeg}
                    onChange={(e) =>
                      atualizarNota(notaSelecionada.id, {
                        inicioSeg: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-[#EADDCB] bg-white px-3 py-2 text-sm font-mono-code"
                  />
                </div>
                <div>
                  <label
                    htmlFor="nota-duracao"
                    className="block text-xs font-bold text-[#2B2118] mb-1"
                  >
                    Duração (s)
                  </label>
                  <input
                    id="nota-duracao"
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={notaSelecionada.duracaoSeg}
                    onChange={(e) =>
                      atualizarNota(notaSelecionada.id, {
                        duracaoSeg: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-[#EADDCB] bg-white px-3 py-2 text-sm font-mono-code"
                  />
                </div>
                <div>
                  <label
                    htmlFor="nota-midi"
                    className="block text-xs font-bold text-[#2B2118] mb-1"
                  >
                    Altura (MIDI)
                  </label>
                  <input
                    id="nota-midi"
                    type="number"
                    min="36"
                    max="84"
                    value={notaSelecionada.midi}
                    onChange={(e) =>
                      atualizarNota(notaSelecionada.id, {
                        midi: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-[#EADDCB] bg-white px-3 py-2 text-sm font-mono-code"
                  />
                  <p className="text-[11px] text-[#1F5236] font-bold mt-1">
                    {midiParaNomeNota(notaSelecionada.midi)} ·{" "}
                    {midiParaFrequenciaHz(notaSelecionada.midi).toFixed(1)} Hz
                  </p>
                </div>
                <div>
                  <label
                    htmlFor="nota-silaba"
                    className="block text-xs font-bold text-[#2B2118] mb-1"
                  >
                    Sílaba
                  </label>
                  <input
                    id="nota-silaba"
                    type="text"
                    value={notaSelecionada.silaba}
                    onChange={(e) =>
                      atualizarNota(notaSelecionada.id, {
                        silaba: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-[#EADDCB] bg-white px-3 py-2 text-sm font-bold"
                  />
                </div>
              </div>
            )}
          </section>

          <section className="lg:col-span-5 coral-card p-4 space-y-3">
            <h3 className="font-serif-hero text-base font-bold text-[#2B2118]">
              Sincronia e Publicação
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="offset-global"
                  className="block text-xs font-bold text-[#2B2118] mb-1"
                >
                  Offset global (ms)
                </label>
                <input
                  id="offset-global"
                  type="number"
                  step="10"
                  value={offsetMs}
                  onChange={(e) => setOffsetMs(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#EADDCB] bg-white px-3 py-2 text-sm font-mono-code"
                />
              </div>
              <div>
                <label
                  htmlFor="duracao-total"
                  className="block text-xs font-bold text-[#2B2118] mb-1"
                >
                  Duração total (s)
                </label>
                <input
                  id="duracao-total"
                  type="number"
                  min="4"
                  step="1"
                  value={duracaoTotalSeg}
                  onChange={(e) => setDuracaoTotalSeg(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#EADDCB] bg-white px-3 py-2 text-sm font-mono-code"
                />
              </div>
            </div>

            {validacao && (
              <div
                data-testid="resultado-validacao"
                className={`rounded-xl p-3 text-xs font-bold ${
                  validacao.valido
                    ? "bg-[#E5EFE8] text-[#1F5236]"
                    : "bg-[#B83B35]/10 border border-[#B83B35]/30 text-[#B83B35]"
                }`}
              >
                {validacao.valido ? (
                  <p>Pacote válido! Pronto para publicar.</p>
                ) : (
                  <ul className="space-y-1">
                    {validacao.erros.map((err, i) => (
                      <li key={i}>• {err}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleValidar}
                className="min-h-[44px] flex-1 px-4 rounded-full border border-[#EADDCB] bg-white hover:bg-[#F1E6D6] text-xs font-extrabold text-[#2B2118] inline-flex items-center justify-center gap-1.5"
              >
                <ShieldCheck className="w-4 h-4 text-[#1F5236]" />
                Validar pacote
              </button>
              <button
                type="button"
                onClick={handlePublicar}
                className="min-h-[44px] flex-1 px-4 rounded-full bg-[#1F5236] hover:bg-[#173F29] text-white text-xs font-extrabold border-b-4 border-[#173F29] inline-flex items-center justify-center gap-1.5"
              >
                <Rocket className="w-4 h-4" />
                Publicar treino
              </button>
            </div>

            {musicaId && (
              <Link
                href={`/treinar/${musicaId}`}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1F5236] hover:underline"
              >
                <Music className="w-3.5 h-3.5" />
                Abrir treino desta música
              </Link>
            )}
          </section>
        </div>
      </main>

      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-50 bg-[#1F5236] text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-lg">
          {toast}
        </div>
      )}

      <BottomNav active="gerenciar" role={role} />
    </div>
  );
}
