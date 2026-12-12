"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Mic,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  Share2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useCoralistaPrefs } from "@/application/hooks/use-coralista-prefs";
import type { DadosEstudoDto } from "@/application/use-cases/estudo/carregar-musica-estudo.usecase";
import { container } from "@/di/container";
import { ROTULOS_AUDIO } from "@/domain/constants/choir.constants";
import type { ArquivoMusica } from "@/domain/entities/arquivo-musica";
import {
  calcularProximoEstadoAB,
  formatarTempoMMSS,
  type EstadoAB,
} from "@/domain/services/acesso.service";

type Velocidade = 1 | 0.75 | 1.25;
const VELOCIDADES: Velocidade[] = [1, 0.75, 1.25];
const DURACAO_SIMULADA_SEED = 180;

function formatarVelocidade(v: Velocidade): string {
  if (v === 0.75) return "0,75x";
  if (v === 1.25) return "1,25x";
  return "1x";
}

interface Props {
  musicaId: string;
}

export function TelaEstudo({ musicaId }: Props) {
  const { naipePadrao } = useCoralistaPrefs();
  const [carregando, setCarregando] = useState(true);
  const [dados, setDados] = useState<DadosEstudoDto | null>(null);
  const [obsExpandida, setObsExpandida] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [toast, setToast] = useState<string | null>(null);

  const [audioSelId, setAudioSelId] = useState<string | null>(null);
  const [tocando, setTocando] = useState(false);
  const [tempoAtual, setTempoAtual] = useState(0);
  const [duracao, setDuracao] = useState(0);
  const [velocidade, setVelocidade] = useState<Velocidade>(1);
  const [loopAB, setLoopAB] = useState<EstadoAB>({ a: null, b: null });

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const preservarTempoRef = useRef<number | null>(null);
  const continuarTocandoRef = useRef(false);

  const mostrarToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    container.carregarMusicaEstudo
      .execute(musicaId)
      .then((res) => {
        if (!ativo) return;
        setDados(res);
        setCarregando(false);
      })
      .catch(() => {
        if (!ativo) return;
        setDados(null);
        setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [musicaId]);

  const audiosOrdenados = useMemo(() => {
    if (!dados) return [];
    return [...dados.arquivosAudio].sort((a, b) => {
      const idxA = ROTULOS_AUDIO.indexOf(a.rotulo as (typeof ROTULOS_AUDIO)[number]);
      const idxB = ROTULOS_AUDIO.indexOf(b.rotulo as (typeof ROTULOS_AUDIO)[number]);
      return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
    });
  }, [dados]);

  useEffect(() => {
    if (!dados || audiosOrdenados.length === 0) {
      setAudioSelId(null);
      return;
    }
    const doNaipe = audiosOrdenados.find((a) => a.rotulo === naipePadrao);
    const completa = audiosOrdenados.find((a) => a.rotulo === "Completa");
    const inicial = doNaipe ?? completa ?? audiosOrdenados[0];
    setAudioSelId((atual) =>
      atual && audiosOrdenados.some((a) => a.id === atual) ? atual : inicial.id
    );
  }, [dados, audiosOrdenados, naipePadrao]);

  const pdfUrl = useMemo(() => {
    if (!dados?.pdfBlob) return null;
    return URL.createObjectURL(dados.pdfBlob);
  }, [dados?.pdfBlob]);

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  const audioUrls = useMemo(() => {
    const map: Record<string, string> = {};
    if (!dados) return map;
    for (const [id, blob] of Object.entries(dados.audioBlobs)) {
      map[id] = URL.createObjectURL(blob);
    }
    return map;
  }, [dados]);

  useEffect(() => {
    return () => {
      for (const url of Object.values(audioUrls)) {
        URL.revokeObjectURL(url);
      }
    };
  }, [audioUrls]);

  const audioAtivo: ArquivoMusica | null = useMemo(
    () => audiosOrdenados.find((a) => a.id === audioSelId) ?? null,
    [audiosOrdenados, audioSelId]
  );

  const audioUrlAtual = audioAtivo ? audioUrls[audioAtivo.id] ?? null : null;

  useEffect(() => {
    if (!audioAtivo) {
      setDuracao(0);
      return;
    }
    if (!audioUrlAtual) {
      setDuracao(DURACAO_SIMULADA_SEED);
    }
  }, [audioAtivo, audioUrlAtual]);

  useEffect(() => {
    const el = audioRef.current;
    if (el) {
      el.playbackRate = velocidade;
    }
  }, [velocidade, audioUrlAtual]);

  useEffect(() => {
    if (!tocando || audioUrlAtual) return;
    const interval = window.setInterval(() => {
      setTempoAtual((prev) => {
        const next = prev + 0.25 * velocidade;
        if (loopAB.a !== null && loopAB.b !== null && loopAB.b > loopAB.a && next >= loopAB.b) {
          return loopAB.a;
        }
        if (next >= duracao) {
          setTocando(false);
          return 0;
        }
        return next;
      });
    }, 250);
    return () => window.clearInterval(interval);
  }, [tocando, audioUrlAtual, velocidade, duracao, loopAB]);

  const avisoSemNaipe = useMemo(() => {
    if (audiosOrdenados.length === 0) return null;
    const temNaipe = audiosOrdenados.some((a) => a.rotulo === naipePadrao);
    return temNaipe ? null : `Ainda não há áudio de ${naipePadrao}`;
  }, [audiosOrdenados, naipePadrao]);

  function selecionarNaipe(arquivo: ArquivoMusica) {
    if (arquivo.id === audioSelId) return;
    preservarTempoRef.current = tempoAtual;
    continuarTocandoRef.current = tocando;
    setAudioSelId(arquivo.id);
  }

  function alternarPlayPause() {
    if (!audioAtivo) return;
    const el = audioRef.current;
    if (audioUrlAtual && el) {
      if (tocando) {
        el.pause();
        setTocando(false);
      } else {
        el.playbackRate = velocidade;
        el.play()
          .then(() => setTocando(true))
          .catch(() => setTocando(false));
      }
      return;
    }
    setTocando((v) => !v);
  }

  function pular(delta: number) {
    const alvo = Math.max(0, Math.min(duracao, tempoAtual + delta));
    setTempoAtual(alvo);
    if (audioUrlAtual && audioRef.current) {
      audioRef.current.currentTime = alvo;
    }
  }

  function handleSeek(novoTempo: number) {
    setTempoAtual(novoTempo);
    if (audioUrlAtual && audioRef.current) {
      audioRef.current.currentTime = novoTempo;
    }
  }

  function alternarVelocidade() {
    const idx = VELOCIDADES.indexOf(velocidade);
    const prox = VELOCIDADES[(idx + 1) % VELOCIDADES.length];
    setVelocidade(prox);
  }

  function alternarAB() {
    const prox = calcularProximoEstadoAB(loopAB, tempoAtual);
    setLoopAB(prox);
    if (prox.a !== null && prox.b !== null && audioUrlAtual && audioRef.current) {
      audioRef.current.currentTime = prox.a;
      setTempoAtual(prox.a);
    }
  }

  async function compartilhar() {
    const url = typeof window !== "undefined" ? window.location.href : "";
    if (typeof navigator !== "undefined" && navigator.share && dados) {
      try {
        await navigator.share({
          title: dados.musica.titulo,
          text: `Estudar ${dados.musica.titulo}`,
          url,
        });
        return;
      } catch {
        // Fallback para copiar link
      }
    }
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(url);
    }
    mostrarToast("Link copiado");
  }

  function baixarArquivos() {
    if (!dados) return;
    let baixouAlgo = false;

    const dispararDownload = (url: string, nome: string) => {
      const a = document.createElement("a");
      a.href = url;
      a.download = nome;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    };

    if (pdfUrl && dados.arquivoPdf) {
      dispararDownload(pdfUrl, dados.arquivoPdf.nomeArquivo);
      baixouAlgo = true;
    }

    if (audioUrlAtual && audioAtivo) {
      dispararDownload(audioUrlAtual, audioAtivo.nomeArquivo);
      baixouAlgo = true;
    }

    if (baixouAlgo) {
      mostrarToast("Download iniciado");
    } else {
      mostrarToast("Envie os arquivos em Gerenciar para baixar offline");
    }
  }

  if (carregando) {
    return (
      <div className="min-h-screen bg-[#F7F2EC] p-4 space-y-4">
        <div className="h-16 rounded-2xl bg-[#265E40]/20 animate-pulse" />
        <div className="h-[60vh] rounded-3xl bg-white/70 animate-pulse" />
      </div>
    );
  }

  if (!dados) {
    return (
      <div className="min-h-screen bg-[#F7F2EC] flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-3xl bg-white border-2 border-[#EADDCB] border-b-4 p-6 text-center space-y-4">
          <h1 className="font-serif-hero text-2xl font-bold text-[#241B17]">
            Esta música não está mais disponível
          </h1>
          <p className="text-sm text-[#6B5B4B]">
            O regente pode ter removido esta música ou ela ainda não foi publicada.
          </p>
          <Link
            href="/repertorio"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-[#265E40] text-white font-bold text-sm border-b-4 border-[#173F29]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Voltar ao repertório
          </Link>
        </div>
      </div>
    );
  }

  const labelAB =
    loopAB.a === null
      ? "A–B"
      : loopAB.b === null
        ? `A ${formatarTempoMMSS(loopAB.a)}`
        : "A–B ativo";

  return (
    <div className="min-h-screen bg-[#F7F2EC] flex flex-col pb-64 md:pb-56">
      <header className="bg-[#265E40] text-white border-b-4 border-[#173F29] sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-3 md:px-6 h-16 flex items-center justify-between gap-3">
          <Link
            href="/repertorio"
            onClick={() => {
              if (audioRef.current) audioRef.current.pause();
            }}
            aria-label="Voltar para repertório"
            className="min-w-[44px] min-h-[44px] px-3 rounded-full bg-white/10 hover:bg-white/20 flex items-center gap-1.5 text-sm font-bold shrink-0"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Voltar</span>
          </Link>

          <div className="min-w-0 text-center flex-1">
            <h1 className="font-serif-hero text-lg md:text-xl font-bold truncate">
              {dados.musica.titulo}
            </h1>
            {dados.apresentacao && (
              <p className="text-[11px] text-white/75 truncate">{dados.apresentacao.nome}</p>
            )}
          </div>

          <button
            type="button"
            onClick={compartilhar}
            aria-label="Compartilhar música"
            className="min-w-[44px] min-h-[44px] px-3 rounded-full bg-[#D69E2E] text-[#241B17] hover:brightness-95 flex items-center gap-1.5 text-xs font-extrabold shrink-0"
          >
            <Share2 className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Compartilhar</span>
          </button>
        </div>
      </header>

      {dados.observacao && (
        <div className="bg-[#F8E2C2] border-b-2 border-[#D69E2E]">
          <div className="max-w-5xl mx-auto px-4 md:px-6">
            <button
              type="button"
              aria-expanded={obsExpandida}
              onClick={() => setObsExpandida((v) => !v)}
              className="w-full py-2.5 flex items-start justify-between gap-2 text-left"
            >
              <div className="min-w-0 flex-1">
                <span className="text-xs font-extrabold text-[#B95738] uppercase tracking-wide mr-2">
                  Observação do regente:
                </span>
                <span
                  className={`text-sm font-semibold text-[#241B17] ${
                    obsExpandida ? "whitespace-normal" : "line-clamp-1 inline"
                  }`}
                >
                  {dados.observacao}
                </span>
              </div>
              {obsExpandida ? (
                <ChevronUp className="w-4 h-4 text-[#241B17] shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#241B17] shrink-0 mt-0.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      )}

      <main className="max-w-5xl w-full mx-auto px-3 md:px-6 py-4 flex-1 flex flex-col">
        {dados.arquivoPdfId ? (
          <div className="rounded-3xl bg-white border-2 border-[#EADDCB] border-b-4 overflow-hidden flex-1 flex flex-col">
            <div className="px-4 py-2.5 bg-[#FCF8F2] border-b border-[#EADDCB] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-[#265E40] shrink-0" aria-hidden="true" />
                <span className="text-xs font-bold text-[#241B17] truncate">
                  {dados.arquivoPdf?.nomeArquivo ?? "Partitura.pdf"}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  aria-label="Diminuir zoom"
                  onClick={() => setZoom((z) => Math.max(50, z - 25))}
                  className="min-w-[44px] min-h-[44px] rounded-full border border-[#EADDCB] bg-white hover:bg-[#F7F2EC] flex items-center justify-center text-[#241B17]"
                >
                  <ZoomOut className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Restaurar zoom para 100%"
                  onClick={() => setZoom(100)}
                  className="min-h-[44px] px-3 rounded-full border border-[#EADDCB] bg-white hover:bg-[#F7F2EC] font-mono-code text-xs font-bold text-[#241B17]"
                >
                  {zoom === 100 ? "100%" : `${zoom}%`}
                </button>
                <button
                  type="button"
                  aria-label="Aumentar zoom"
                  onClick={() => setZoom((z) => Math.min(200, z + 25))}
                  className="min-w-[44px] min-h-[44px] rounded-full border border-[#EADDCB] bg-white hover:bg-[#F7F2EC] flex items-center justify-center text-[#241B17]"
                >
                  <ZoomIn className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-[#FAF3ED] p-3 md:p-5">
              {pdfUrl ? (
                <div
                  style={{ width: `${zoom}%`, minWidth: "100%" }}
                  className="mx-auto transition-[width] duration-150"
                >
                  <iframe
                    src={pdfUrl}
                    title={`Partitura de ${dados.musica.titulo}`}
                    className="w-full h-[58vh] rounded-xl border border-[#EADDCB] bg-white"
                  />
                </div>
              ) : (
                <div
                  style={{ transform: `scale(${zoom / 100})`, transformOrigin: "top center" }}
                  className="max-w-2xl mx-auto rounded-2xl bg-white border-2 border-dashed border-[#D69E2E] p-8 text-center space-y-3"
                >
                  <FileText className="w-10 h-10 text-[#265E40] mx-auto" aria-hidden="true" />
                  <p className="font-serif-hero text-lg font-bold text-[#241B17]">
                    {dados.musica.titulo}
                  </p>
                  <p className="text-xs font-mono-code text-[#6B5B4B]">
                    {dados.arquivoPdf?.nomeArquivo} · Zoom {zoom}%
                  </p>
                  <p className="text-xs text-[#6B5B4B]">
                    Pré-visualização da partitura local. Envie um arquivo PDF real em Gerenciar para abrir o documento completo.
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-3xl bg-white border-2 border-[#EADDCB] border-b-4 p-10 text-center space-y-2 my-auto">
            <FileText className="w-10 h-10 text-[#B95738] mx-auto" aria-hidden="true" />
            <p className="font-serif-hero text-xl font-bold text-[#241B17]">
              Partitura ainda não publicada
            </p>
            <p className="text-sm text-[#6B5B4B]">
              Você já pode estudar ouvindo os áudios disponíveis no player abaixo.
            </p>
          </div>
        )}
      </main>

      {audioUrlAtual && (
        <audio
          ref={audioRef}
          src={audioUrlAtual}
          onLoadedMetadata={(e) => {
            const el = e.currentTarget;
            const total = Number.isFinite(el.duration) ? el.duration : 0;
            setDuracao(total);
            el.playbackRate = velocidade;
            if (preservarTempoRef.current !== null) {
              el.currentTime = Math.min(preservarTempoRef.current, total || preservarTempoRef.current);
              preservarTempoRef.current = null;
            }
            if (continuarTocandoRef.current) {
              continuarTocandoRef.current = false;
              el.play()
                .then(() => setTocando(true))
                .catch(() => setTocando(false));
            }
          }}
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            const t = el.currentTime;
            if (loopAB.a !== null && loopAB.b !== null && loopAB.b > loopAB.a && t >= loopAB.b) {
              el.currentTime = loopAB.a;
              setTempoAtual(loopAB.a);
              return;
            }
            setTempoAtual(t);
          }}
          onEnded={() => setTocando(false)}
        />
      )}

      <footer className="fixed bottom-0 inset-x-0 z-30 bg-[#FCF8F2] border-t-2 border-[#EADDCB] shadow-lg">
        <div className="max-w-5xl mx-auto px-3 md:px-6 py-3 space-y-2.5">
          {audiosOrdenados.length > 0 ? (
            <>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {audiosOrdenados.map((arq) => {
                  const ativo = arq.id === audioSelId;
                  return (
                    <button
                      key={arq.id}
                      type="button"
                      aria-pressed={ativo}
                      onClick={() => selecionarNaipe(arq)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap border-2 transition-colors min-h-[36px] ${
                        ativo
                          ? "bg-[#265E40] text-white border-[#D69E2E]"
                          : "bg-[#F7F2EC] text-[#241B17] border-[#EADDCB] hover:bg-[#F1E6D6]"
                      }`}
                    >
                      {arq.rotulo}
                    </button>
                  );
                })}
                {avisoSemNaipe && (
                  <span className="text-[11px] font-semibold text-[#B95738] whitespace-nowrap pl-1">
                    {avisoSemNaipe}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <span className="font-mono-code text-xs font-bold text-[#241B17] w-11 text-right shrink-0">
                  {formatarTempoMMSS(tempoAtual)}
                </span>
                <div className="relative flex-1 flex items-center">
                  <input
                    type="range"
                    aria-label="Posição do áudio"
                    min={0}
                    max={duracao || 1}
                    step={0.1}
                    value={Math.min(tempoAtual, duracao || 1)}
                    onChange={(e) => handleSeek(Number(e.target.value))}
                    className="w-full accent-[#265E40] cursor-pointer"
                  />
                </div>
                <span className="font-mono-code text-xs font-bold text-[#6B5B4B] w-11 shrink-0">
                  {formatarTempoMMSS(duracao)}
                </span>
              </div>

              {loopAB.a !== null && (
                <p className="text-[11px] font-mono-code font-bold text-[#B95738] text-center">
                  Trecho A–B: {formatarTempoMMSS(loopAB.a)}
                  {loopAB.b !== null ? ` até ${formatarTempoMMSS(loopAB.b)}` : " (toque A–B novamente para marcar B)"}
                </p>
              )}

              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={alternarVelocidade}
                    aria-label="Velocidade de reprodução"
                    className="min-w-[52px] min-h-[44px] px-2.5 rounded-full bg-[#F7F2EC] border border-[#EADDCB] font-mono-code text-xs font-extrabold text-[#241B17] hover:bg-[#F1E6D6]"
                  >
                    {formatarVelocidade(velocidade)}
                  </button>

                  <button
                    type="button"
                    onClick={alternarAB}
                    aria-pressed={loopAB.a !== null}
                    className={`min-h-[44px] px-3 rounded-full border text-xs font-extrabold flex items-center gap-1 ${
                      loopAB.b !== null
                        ? "bg-[#B95738] text-white border-[#B95738]"
                        : loopAB.a !== null
                          ? "bg-[#F8E2C2] text-[#241B17] border-[#D69E2E]"
                          : "bg-[#F7F2EC] text-[#241B17] border-[#EADDCB] hover:bg-[#F1E6D6]"
                    }`}
                  >
                    <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{labelAB}</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => pular(-10)}
                    aria-label="Voltar 10 segundos"
                    className="min-w-[44px] min-h-[44px] px-2.5 rounded-full bg-[#F7F2EC] border border-[#EADDCB] text-xs font-extrabold text-[#241B17] hover:bg-[#F1E6D6] flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>-10s</span>
                  </button>

                  <button
                    type="button"
                    onClick={alternarPlayPause}
                    aria-label={tocando ? "Pausar" : "Tocar"}
                    className="min-h-[44px] px-5 rounded-full bg-[#265E40] hover:bg-[#173F29] text-white font-extrabold text-sm border-b-4 border-[#173F29] flex items-center gap-1.5"
                  >
                    {tocando ? (
                      <>
                        <Pause className="w-4 h-4" aria-hidden="true" />
                        <span>Pausar</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" aria-hidden="true" />
                        <span>Tocar</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => pular(10)}
                    aria-label="Avançar 10 segundos"
                    className="min-w-[44px] min-h-[44px] px-2.5 rounded-full bg-[#F7F2EC] border border-[#EADDCB] text-xs font-extrabold text-[#241B17] hover:bg-[#F1E6D6] flex items-center gap-1"
                  >
                    <span>+10s</span>
                    <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={baixarArquivos}
                    aria-label="Baixar arquivos"
                    className="min-h-[44px] px-3 rounded-full bg-[#F7F2EC] border border-[#EADDCB] text-xs font-extrabold text-[#241B17] hover:bg-[#F1E6D6] flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Baixar</span>
                  </button>

                  {dados.musica.possuiTreino && (
                    <Link
                      href={`/treinar/${dados.musica.id}`}
                      className="min-h-[44px] px-4 rounded-full bg-[#D69E2E] text-[#241B17] font-extrabold text-xs border-b-4 border-[#A87A1E] flex items-center gap-1.5"
                    >
                      <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Treinar</span>
                    </Link>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="flex items-center justify-between gap-3 py-1">
              <p className="text-xs font-semibold text-[#6B5B4B]">
                Nenhum áudio disponível para esta música ainda.
              </p>
              <div className="flex items-center gap-2">
                {dados.arquivoPdfId && (
                  <button
                    type="button"
                    onClick={baixarArquivos}
                    className="min-h-[44px] px-3.5 rounded-full bg-[#F7F2EC] border border-[#EADDCB] text-xs font-extrabold text-[#241B17] flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Baixar</span>
                  </button>
                )}
                {dados.musica.possuiTreino && (
                  <Link
                    href={`/treinar/${dados.musica.id}`}
                    className="min-h-[44px] px-4 rounded-full bg-[#D69E2E] text-[#241B17] font-extrabold text-xs border-b-4 border-[#A87A1E] flex items-center gap-1.5"
                  >
                    <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Treinar</span>
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      </footer>

      {toast && (
        <div className="fixed top-20 right-4 z-50 bg-[#265E40] text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
