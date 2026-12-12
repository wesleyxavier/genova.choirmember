"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Award,
  BookOpen,
  Check,
  Flame,
  Lock,
  Mic,
  Music,
  Sparkles,
  Star,
  Trophy,
} from "lucide-react";
import { useCoralistaPrefs } from "@/application/hooks/use-coralista-prefs";
import { useUserRole } from "@/application/hooks/use-user-role";
import type { DadosRepertorioDto } from "@/application/use-cases/repertorio/listar-repertorio.usecase";
import { container } from "@/di/container";
import { NAIPES } from "@/domain/constants/choir.constants";
import type { Musica } from "@/domain/entities/coral";
import type { ProgressoDesafio } from "@/domain/entities/treino";
import { resumirFaixasAudio } from "@/domain/services/musica.service";
import { CONQUISTAS_CATALOGO } from "@/domain/services/treino.service";
import { DEFAULT_CORAL_SLUG } from "@/infrastructure/config/env";
import { BottomNav } from "../shared/BottomNav";
import { TopNav } from "../shared/TopNav";

type AbaDesafios = "trilha" | "conquistas";
type EstadoNoTrilha = "concluida" | "proxima" | "futura";

export function TelaDesafios() {
  const [role] = useUserRole();
  const { naipePadrao, setNaipePadrao, modoDesafio, setModoDesafio } =
    useCoralistaPrefs();

  const [dados, setDados] = useState<DadosRepertorioDto | null>(null);
  const [apresentacaoId, setApresentacaoId] = useState("");
  const [progresso, setProgresso] = useState<ProgressoDesafio>(() =>
    container.pacoteTreinoRepo.obterProgressoDesafio()
  );
  const [musicasComTreinoIds, setMusicasComTreinoIds] = useState<string[]>([]);
  const [aba, setAba] = useState<AbaDesafios>("trilha");
  const [noSelecionadoId, setNoSelecionadoId] = useState<string | null>(null);

  useEffect(() => {
    setProgresso(container.pacoteTreinoRepo.obterProgressoDesafio());
    setMusicasComTreinoIds(
      container.pacoteTreinoRepo.listarMusicasIdsComTreinoPublicado()
    );

    container.listarRepertorio
      .execute(DEFAULT_CORAL_SLUG, true)
      .then((res) => {
        setDados(res);
        const atual =
          res.apresentacoes.find((a) => a.status === "atual") ??
          res.apresentacoes[0];
        if (atual) setApresentacaoId(atual.id);
      });
  }, []);

  const musicasDaApresentacao = useMemo(() => {
    if (!dados) return [];
    return dados.musicas.filter((m) => m.apresentacaoId === apresentacaoId);
  }, [dados, apresentacaoId]);

  const nosTrilha = useMemo(() => {
    let achouProxima = false;
    return musicasDaApresentacao.map((m): { musica: Musica; estado: EstadoNoTrilha } => {
      if (progresso.musicasConcluidasIds.includes(m.id)) {
        return { musica: m, estado: "concluida" };
      }
      if (!achouProxima) {
        achouProxima = true;
        return { musica: m, estado: "proxima" };
      }
      return { musica: m, estado: "futura" };
    });
  }, [musicasDaApresentacao, progresso.musicasConcluidasIds]);

  useEffect(() => {
    if (nosTrilha.length === 0) {
      setNoSelecionadoId(null);
      return;
    }
    if (!noSelecionadoId || !nosTrilha.some((n) => n.musica.id === noSelecionadoId)) {
      const proxima = nosTrilha.find((n) => n.estado === "proxima") ?? nosTrilha[0];
      setNoSelecionadoId(proxima.musica.id);
    }
  }, [nosTrilha, noSelecionadoId]);

  const noSelecionado = useMemo(
    () => nosTrilha.find((n) => n.musica.id === noSelecionadoId) ?? null,
    [nosTrilha, noSelecionadoId]
  );

  const renderIconeConquista = (
    icone: "mic" | "flame" | "trophy" | "star" | "music"
  ) => {
    if (icone === "flame") return <Flame className="w-5 h-5" />;
    if (icone === "trophy") return <Trophy className="w-5 h-5" />;
    if (icone === "star") return <Star className="w-5 h-5" />;
    if (icone === "music") return <Music className="w-5 h-5" />;
    return <Mic className="w-5 h-5" />;
  };

  return (
    <div className="min-h-screen bg-[#F8F1E6] pb-24 md:pb-10">
      {/* Cabeçalho com Ofensiva e XP Total */}
      <header className="bg-[#1F5236] text-white border-b-4 border-[#E8913A]">
        <div className="max-w-6xl mx-auto px-4 md:px-8 py-4 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-white/80 font-semibold">
                {dados?.coral.nome ?? "Coral Jardim Alvorada"}
              </p>
              <h1 className="font-serif-hero text-2xl font-bold">Desafios</h1>
            </div>

            <div className="flex items-center gap-3">
              <TopNav active="desafios" role={role} />
              <div className="flex items-center gap-2">
                <div
                  data-testid="ofensiva-dias"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#E07B2C] px-3.5 py-1.5 text-xs font-extrabold text-white"
                >
                  <Flame className="w-4 h-4" />
                  <span>{progresso.ofensivaDias} dias</span>
                </div>
                <div
                  data-testid="xp-total"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#E3C35B] px-3.5 py-1.5 text-xs font-mono-code font-extrabold text-[#241B17]"
                >
                  <Trophy className="w-4 h-4" />
                  <span>{progresso.xpTotal} XP</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 md:px-8 py-6 space-y-5">
        {!modoDesafio && (
          <div className="coral-card p-4 bg-[#F8E2C2] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-[#E07B2C] shrink-0" />
              <div>
                <p className="text-sm font-extrabold text-[#2B2118]">
                  Quer ensaiar no Modo Desafio?
                </p>
                <p className="text-xs text-[#6B5B4B]">
                  Ative para ganhar XP, manter ofensiva e desbloquear conquistas ao treinar.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setModoDesafio(true)}
              className="min-h-[44px] px-4 rounded-full bg-[#1F5236] text-white text-xs font-extrabold"
            >
              Aceitar desafio
            </button>
          </div>
        )}

        {/* Abas Trilha / Conquistas + Seletor de Naipe */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-full bg-[#F1E6D6] p-1 border border-[#EADDCB]">
            <button
              type="button"
              onClick={() => setAba("trilha")}
              className={`min-h-[40px] px-4 rounded-full text-xs font-extrabold transition ${
                aba === "trilha"
                  ? "bg-[#1F5236] text-white"
                  : "text-[#2B2118] hover:bg-[#EADDCB]/60"
              }`}
            >
              Trilha
            </button>
            <button
              type="button"
              onClick={() => setAba("conquistas")}
              className={`min-h-[40px] px-4 rounded-full text-xs font-extrabold transition inline-flex items-center gap-1.5 ${
                aba === "conquistas"
                  ? "bg-[#1F5236] text-white"
                  : "text-[#2B2118] hover:bg-[#EADDCB]/60"
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Conquistas</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {NAIPES.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setNaipePadrao(n)}
                className={`min-h-[40px] px-3 rounded-full text-xs font-extrabold ${
                  naipePadrao === n
                    ? "bg-[#1F5236] text-white"
                    : "bg-[#FCF8F2] border border-[#EADDCB] text-[#2B2118]"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        {aba === "trilha" && (
          <div className="space-y-5">
            {/* Seletor de apresentação */}
            {dados && (
              <div className="flex flex-wrap items-center gap-2">
                {dados.apresentacoes.map((ap) => {
                  const sel = ap.id === apresentacaoId;
                  return (
                    <button
                      key={ap.id}
                      type="button"
                      onClick={() => setApresentacaoId(ap.id)}
                      className={`min-h-[44px] px-4 rounded-full text-xs font-extrabold transition ${
                        sel
                          ? "bg-[#E3C35B] text-[#241B17] border-b-4 border-[#A88B2E]"
                          : "bg-[#FCF8F2] border border-[#EADDCB] text-[#2B2118]"
                      }`}
                    >
                      {ap.nome}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Trilha sequencial de nós */}
              <section className="lg:col-span-7 coral-card p-5 space-y-4">
                <h2 className="font-serif-hero text-lg font-bold text-[#2B2118]">
                  Trilha de ensaio
                </h2>

                {nosTrilha.length === 0 ? (
                  <p className="text-xs text-[#6B5B4B]">
                    Nenhuma música nesta apresentação.
                  </p>
                ) : (
                  <ol className="space-y-3">
                    {nosTrilha.map(({ musica, estado }, index) => {
                      const selecionado = musica.id === noSelecionadoId;
                      return (
                        <li key={musica.id} className="relative">
                          <button
                            type="button"
                            data-testid={`no-trilha-${musica.id}`}
                            onClick={() => setNoSelecionadoId(musica.id)}
                            className={`w-full rounded-2xl p-4 flex items-center justify-between gap-3 text-left transition border-2 ${
                              selecionado
                                ? "ring-2 ring-[#241B17]"
                                : ""
                            } ${
                              estado === "concluida"
                                ? "bg-[#E5EFE8] border-[#1F5236] text-[#1F5236]"
                                : estado === "proxima"
                                  ? "bg-[#F5E7B8] border-[#E3C35B] text-[#241B17]"
                                  : "bg-[#FCF8F2] border-[#EADDCB] text-[#2B2118]"
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className={`w-10 h-10 rounded-full flex items-center justify-center font-mono-code text-sm font-extrabold shrink-0 ${
                                  estado === "concluida"
                                    ? "bg-[#1F5236] text-white"
                                    : estado === "proxima"
                                      ? "bg-[#E3C35B] text-[#241B17]"
                                      : "bg-[#F1E6D6] text-[#6B5B4B]"
                                }`}
                              >
                                {estado === "concluida" ? (
                                  <Check className="w-5 h-5" />
                                ) : (
                                  index + 1
                                )}
                              </span>
                              <div className="min-w-0">
                                <p className="font-bold text-sm truncate">
                                  {musica.titulo}
                                </p>
                                <p className="text-xs opacity-80 truncate">
                                  {resumirFaixasAudio(musica.arquivos)}
                                </p>
                              </div>
                            </div>

                            <span
                              className={`text-[11px] font-extrabold px-3 py-1 rounded-full shrink-0 ${
                                estado === "concluida"
                                  ? "bg-[#1F5236] text-white"
                                  : estado === "proxima"
                                    ? "bg-[#E07B2C] text-white"
                                    : "bg-[#F1E6D6] text-[#6B5B4B]"
                              }`}
                            >
                              {estado === "concluida"
                                ? "Concluída"
                                : estado === "proxima"
                                  ? "Próxima"
                                  : "Futura"}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </section>

              {/* Balão da música selecionada */}
              <section className="lg:col-span-5">
                {noSelecionado && (
                  <div
                    data-testid="balao-musica-trilha"
                    className="coral-card p-5 border-2 border-[#1F5236] space-y-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#E07B2C]">
                          Fase selecionada · {naipePadrao}
                        </p>
                        <h3 className="font-serif-hero text-xl font-bold text-[#2B2118]">
                          {noSelecionado.musica.titulo}
                        </h3>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-[#F5E7B8] text-[#241B17] text-xs font-mono-code font-extrabold shrink-0">
                        +100 XP
                      </span>
                    </div>

                    <p className="text-xs text-[#6B5B4B]">
                      {resumirFaixasAudio(noSelecionado.musica.arquivos)}
                    </p>

                    <div className="space-y-2.5 pt-1">
                      {(noSelecionado.musica.possuiTreino ||
                        musicasComTreinoIds.includes(noSelecionado.musica.id)) && (
                        <Link
                          href={`/treinar/${noSelecionado.musica.id}`}
                          className="w-full min-h-[44px] px-4 py-2.5 rounded-full bg-[#E3C35B] hover:brightness-95 text-[#241B17] text-xs font-extrabold border-b-4 border-[#A88B2E] flex items-center justify-center gap-2"
                        >
                          <Mic className="w-4 h-4" />
                          <span>Treinar afinação</span>
                        </Link>
                      )}

                      <Link
                        href={`/estudo/${noSelecionado.musica.id}`}
                        className="w-full min-h-[44px] px-4 py-2.5 rounded-full bg-[#1F5236] hover:bg-[#173F29] text-white text-xs font-extrabold border-b-4 border-[#173F29] flex items-center justify-center gap-2"
                      >
                        <BookOpen className="w-4 h-4" />
                        <span>Ouvir áudio e ler PDF</span>
                      </Link>
                    </div>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {aba === "conquistas" && (
          <section
            data-testid="lista-conquistas"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            {CONQUISTAS_CATALOGO.map((c) => {
              const desbloqueada = progresso.conquistasIds.includes(c.id);
              return (
                <div
                  key={c.id}
                  className={`coral-card p-4 flex items-start gap-3 ${
                    desbloqueada
                      ? "border-2 border-[#1F5236] bg-[#E5EFE8]"
                      : "opacity-75"
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${
                      desbloqueada
                        ? "bg-[#E3C35B] text-[#241B17]"
                        : "bg-[#F1E6D6] text-[#6B5B4B]"
                    }`}
                  >
                    {desbloqueada ? (
                      renderIconeConquista(c.icone)
                    ) : (
                      <Lock className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-sm text-[#2B2118]">
                        {c.titulo}
                      </p>
                      {desbloqueada && (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#1F5236] text-white">
                          Conquistada
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#6B5B4B] mt-1">{c.descricao}</p>
                  </div>
                </div>
              );
            })}
          </section>
        )}
      </main>

      <BottomNav active="desafios" role={role} />
    </div>
  );
}
