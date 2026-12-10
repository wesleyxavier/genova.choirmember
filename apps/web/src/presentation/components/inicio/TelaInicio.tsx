"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  ChevronRight,
  Copy,
  Mic,
  Music,
  Play,
  Plus,
  Star,
  Trophy,
  User,
  Users,
  Volume2,
} from "lucide-react";
import { useUserRole } from "@/application/hooks/use-user-role";
import type { DadosInicioDto } from "@/application/use-cases/home/carregar-inicio.usecase";
import { container } from "@/di/container";
import { resumirFaixasAudio } from "@/domain/services/musica.service";
import { DEFAULT_CORAL_SLUG } from "@/infrastructure/config/env";
import { BottomNav } from "../shared/BottomNav";
import { TopNav } from "../shared/TopNav";

export function TelaInicio() {
  const [role, toggleRole] = useUserRole();
  const [dados, setDados] = useState<DadosInicioDto | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    container.carregarInicio
      .execute(DEFAULT_CORAL_SLUG)
      .then(setDados)
      .catch(() => setErro("Não foi possível carregar os dados locais."));
  }, []);

  function mostrarToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }

  async function copiarLink() {
    const url = typeof window !== "undefined" ? window.location.origin : "";
    await navigator.clipboard?.writeText(url);
    mostrarToast("Link copiado");
  }

  const destaque = dados?.musicasPublicadas[0] ?? null;

  return (
    <div className="min-h-screen bg-[#F8F1E6] pb-20 md:pb-10">
      <header className="bg-[#1F5236] text-white border-b-4 border-[#E8913A]">
        <div className="max-w-6xl mx-auto px-4 md:px-8 py-4 md:py-5 flex items-center justify-between gap-4">
          <div>
            {role === "regente" ? (
              <>
                <span className="inline-block bg-[#E07B2C] text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full mb-1">
                  Painel do Regente
                </span>
                <h1 className="font-serif-hero text-2xl md:text-3xl font-bold leading-tight">
                  Bem-vindo, Maestro!
                </h1>
                <p className="text-xs md:text-sm text-white/80">
                  {dados?.coral.nome ?? "Coral Jardim Alvorada"}
                </p>
              </>
            ) : (
              <>
                <p className="text-xs text-white/80 font-semibold">
                  {dados?.coral.nome ?? "Coral Jardim Alvorada"}
                </p>
                <h1 className="font-serif-hero text-2xl md:text-3xl font-bold leading-tight">
                  Olá, Coralista!
                </h1>
                <p className="text-xs md:text-sm text-white/80 mt-0.5">
                  Partiu ensaiar? Tem música nova esperando por você.
                </p>
              </>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <TopNav active="inicio" role={role} />
            <button
              type="button"
              onClick={toggleRole}
              className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors whitespace-nowrap"
            >
              {role === "regente" ? "Modo coralista" : "Modo regente"}
            </button>
            <div
              aria-hidden="true"
              className="w-10 h-10 rounded-full bg-white text-[#1F5236] flex items-center justify-center shrink-0"
            >
              <User className="w-5 h-5" />
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 md:px-8 py-6">
        {erro && (
          <div className="coral-card p-4 text-sm text-[#B83B35] mb-4">{erro}</div>
        )}

        {!dados && !erro && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="coral-card h-56 animate-pulse" />
            <div className="coral-card h-56 animate-pulse" />
          </div>
        )}

        {dados && role === "regente" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <section className="space-y-4">
              <h2 className="font-serif-hero text-xl font-bold text-[#2B2118]">Seu coral</h2>

              <div className="coral-card p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-[#6B5B4B] font-semibold">Próxima apresentação</p>
                  <p className="text-lg font-extrabold text-[#2B2118]">
                    {dados.apresentacaoAtual?.nome ?? "Nenhuma apresentação ativa"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={copiarLink}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#EADDCB] bg-[#FCF8F2] text-sm font-bold text-[#2B2118] hover:bg-[#F1E6D6]"
                >
                  <Copy className="w-4 h-4" />
                  Copiar link
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-2xl bg-[#E5EFE8] p-4 text-center">
                  <p className="text-2xl font-extrabold text-[#1F5236]">
                    {dados.musicasPublicadas.length}
                  </p>
                  <p className="text-xs text-[#2B2118]">músicas publicadas</p>
                </div>
                <div className="rounded-2xl bg-[#F8E2C2] p-4 text-center">
                  <p className="text-2xl font-extrabold text-[#2B2118]">
                    {dados.apresentacoes.length}
                  </p>
                  <p className="text-xs text-[#2B2118]">apresentações</p>
                </div>
                <div className="rounded-2xl bg-[#E5EFE8] p-4 text-center">
                  <p className="text-2xl font-extrabold text-[#1F5236]">
                    {dados.pendencias.length}
                  </p>
                  <p className="text-xs text-[#2B2118]">pendências</p>
                </div>
              </div>

              <div className="coral-card p-4">
                <div className="flex items-center gap-2 mb-3">
                  <AlertTriangle className="w-4 h-4 text-[#E07B2C]" />
                  <h3 className="font-bold text-sm text-[#2B2118]">Precisa de atenção</h3>
                </div>
                {dados.pendencias.length === 0 ? (
                  <p className="text-xs text-[#6B5B4B]">Todas as músicas estão completas.</p>
                ) : (
                  <ul className="divide-y divide-[#EADDCB]">
                    {dados.pendencias.map((item) => (
                      <li key={item.musicaId}>
                        <Link
                          href={`/gerenciar?musica=${item.musicaId}`}
                          className="flex items-center justify-between py-2.5 hover:bg-[#F8F1E6] rounded-lg px-2 transition-colors"
                        >
                          <span className="flex items-center gap-2 text-sm font-semibold text-[#2B2118]">
                            <Music className="w-4 h-4 text-[#1F5236]" />
                            {item.titulo}
                          </span>
                          <span className="flex items-center gap-2">
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#F8E2C2] text-[#2B2118]">
                              {item.situacao}
                            </span>
                            <ChevronRight className="w-4 h-4 text-[#6B5B4B]" />
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <Link
                  href="/gerenciar?novo=1"
                  className="rounded-2xl bg-[#F6E0BF] p-3 flex flex-col items-center justify-center gap-1.5 text-center hover:brightness-95"
                >
                  <Plus className="w-5 h-5 text-[#1F5236]" />
                  <span className="text-xs font-bold text-[#2B2118]">Nova música</span>
                </Link>
                <Link
                  href="/repertorio"
                  className="rounded-2xl bg-[#F6E0BF] p-3 flex flex-col items-center justify-center gap-1.5 text-center hover:brightness-95"
                >
                  <Music className="w-5 h-5 text-[#1F5236]" />
                  <span className="text-xs font-bold text-[#2B2118]">Repertório</span>
                </Link>
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="relative rounded-2xl bg-[#F6E0BF]/60 p-3 flex flex-col items-center justify-center gap-1.5 text-center opacity-60 cursor-not-allowed"
                >
                  <span className="absolute -top-2 right-2 bg-[#2B2118] text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                    etapa 3
                  </span>
                  <Users className="w-5 h-5 text-[#1F5236]" />
                  <span className="text-xs font-bold text-[#2B2118]">Convidar membros</span>
                </button>
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="rounded-2xl bg-[#F6E0BF]/60 p-3 flex flex-col items-center justify-center gap-1.5 text-center opacity-60 cursor-not-allowed"
                >
                  <BarChart3 className="w-5 h-5 text-[#1F5236]" />
                  <span className="text-xs font-bold text-[#2B2118]">Estatísticas</span>
                </button>
              </div>
            </section>

            <section className="space-y-4">
              <h2 className="font-serif-hero text-xl font-bold text-[#2B2118]">Seu ensaio</h2>

              <div className="rounded-2xl bg-[#1F5236] text-white p-5 space-y-4 shadow-md">
                <p className="text-[11px] font-bold tracking-wider uppercase text-[#E8913A]">
                  CONTINUE DE ONDE PAROU
                </p>
                <div>
                  <p className="font-serif-hero text-xl font-bold">
                    {destaque?.titulo ?? "Nenhuma música publicada"}
                  </p>
                  <p className="text-xs text-white/75 mt-0.5">
                    {destaque ? resumirFaixasAudio(destaque.arquivos) : "Cadastre músicas em Gerenciar"}
                  </p>
                </div>
                <div className="h-2 rounded-full bg-white/20 overflow-hidden">
                  <div className="h-full w-1/3 bg-[#E8913A] rounded-full" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    title="Tela de estudo em breve"
                    className="rounded-full bg-[#E8913A]/70 text-[#2B2118] font-bold py-2.5 px-4 text-sm flex items-center justify-center gap-2 cursor-not-allowed"
                  >
                    <Play className="w-4 h-4" />
                    Estudar
                  </button>
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    title="Em breve"
                    className="rounded-full border border-white/30 text-white/60 font-bold py-2.5 px-4 text-sm flex items-center justify-center gap-2 cursor-not-allowed"
                  >
                    <Mic className="w-4 h-4" />
                    Treinar
                  </button>
                </div>
              </div>

              <div className="coral-card p-4 flex items-center gap-3 opacity-60">
                <div className="w-10 h-10 rounded-full bg-[#F8E2C2] flex items-center justify-center shrink-0">
                  <Star className="w-5 h-5 text-[#E07B2C]" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-bold text-[#2B2118]">Seu treino de afinação</p>
                  <p className="text-xs text-[#6B5B4B]">Disponível em breve (Etapa 2)</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <Link
                  href="/repertorio"
                  className="coral-card p-3 flex flex-col items-center justify-center gap-1.5 text-center hover:bg-[#F1E6D6]"
                >
                  <BookOpen className="w-5 h-5 text-[#1F5236]" />
                  <span className="text-xs font-bold text-[#2B2118]">Estudar repertório</span>
                </Link>
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="coral-card p-3 flex flex-col items-center justify-center gap-1.5 text-center opacity-55 cursor-not-allowed"
                >
                  <Mic className="w-5 h-5 text-[#E07B2C]" />
                  <span className="text-xs font-bold text-[#2B2118]">Treinar afinação</span>
                </button>
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="coral-card p-3 flex flex-col items-center justify-center gap-1.5 text-center opacity-55 cursor-not-allowed"
                >
                  <Trophy className="w-5 h-5 text-[#E8913A]" />
                  <span className="text-xs font-bold text-[#2B2118]">Desafios</span>
                </button>
              </div>
            </section>
          </div>
        )}

        {dados && role === "coralista" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <section className="space-y-4">
              <div className="rounded-2xl bg-[#1F5236] text-white p-5 space-y-4 shadow-md">
                <p className="text-[11px] font-bold tracking-wider uppercase text-[#E8913A]">
                  CONTINUE DE ONDE PAROU
                </p>
                <div>
                  <p className="font-serif-hero text-xl font-bold">
                    {destaque?.titulo ?? "Nenhuma música publicada"}
                  </p>
                  <p className="text-xs text-white/75 mt-0.5">
                    {destaque ? resumirFaixasAudio(destaque.arquivos) : "Aguarde novas músicas"}
                  </p>
                </div>
                <div className="h-2 rounded-full bg-white/20 overflow-hidden">
                  <div className="h-full w-1/3 bg-[#E8913A] rounded-full" />
                </div>
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  title="Tela de estudo em breve"
                  className="w-full rounded-full bg-[#E8913A]/80 text-[#2B2118] font-bold py-3 px-4 text-sm flex items-center justify-center gap-2 cursor-not-allowed"
                >
                  <Play className="w-4 h-4" />
                  Continuar estudando
                </button>
              </div>

              {dados.coral.recadoRegente && (
                <div className="rounded-2xl bg-[#F8E2C2] p-4 flex items-start gap-3">
                  <Volume2 className="w-5 h-5 text-[#E07B2C] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-[#2B2118]">Recado do regente</p>
                    <p className="text-xs text-[#2B2118]/90 mt-1">{dados.coral.recadoRegente}</p>
                  </div>
                </div>
              )}
            </section>

            <section className="space-y-4">
              <div className="coral-card p-4">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-serif-hero text-lg font-bold text-[#2B2118]">Novidades</h2>
                  <Link
                    href="/repertorio"
                    className="text-xs font-bold text-[#1F5236] hover:underline flex items-center gap-0.5"
                  >
                    Ver repertório
                    <ChevronRight className="w-4 h-4" />
                  </Link>
                </div>
                <ul className="divide-y divide-[#EADDCB]">
                  {dados.musicasPublicadas.slice(0, 4).map((m, idx) => (
                    <li key={m.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Music className="w-4 h-4 text-[#1F5236] shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#2B2118] truncate">{m.titulo}</p>
                          <p className="text-xs text-[#6B5B4B] truncate">
                            {resumirFaixasAudio(m.arquivos)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${
                          idx === 0
                            ? "bg-[#E07B2C] text-white"
                            : "bg-[#F8E2C2] text-[#2B2118]"
                        }`}
                      >
                        {idx === 0 ? "Novo" : "Atualizado"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Link href="/repertorio" className="coral-card p-4 hover:bg-[#F1E6D6]">
                  <BookOpen className="w-5 h-5 text-[#1F5236] mb-2" />
                  <p className="text-sm font-bold text-[#2B2118]">Repertório</p>
                  <p className="text-xs text-[#6B5B4B]">Todas as apresentações</p>
                </Link>
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="coral-card p-4 text-left opacity-55 cursor-not-allowed"
                >
                  <Mic className="w-5 h-5 text-[#E07B2C] mb-2" />
                  <p className="text-sm font-bold text-[#2B2118]">Treinar</p>
                  <p className="text-xs text-[#6B5B4B]">Em breve</p>
                </button>
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="coral-card p-4 text-left opacity-55 cursor-not-allowed"
                >
                  <Trophy className="w-5 h-5 text-[#E8913A] mb-2" />
                  <p className="text-sm font-bold text-[#2B2118]">Desafios</p>
                  <p className="text-xs text-[#6B5B4B]">Em breve</p>
                </button>
              </div>
            </section>
          </div>
        )}
      </main>

      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-50 bg-[#1F5236] text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-lg">
          {toast}
        </div>
      )}

      <BottomNav active="inicio" role={role} />
    </div>
  );
}
