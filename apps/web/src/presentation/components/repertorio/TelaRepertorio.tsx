"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronRight, ExternalLink, Menu, Music, Search, X } from "lucide-react";
import { useUserRole } from "@/application/hooks/use-user-role";
import type { DadosRepertorioDto } from "@/application/use-cases/repertorio/listar-repertorio.usecase";
import { container } from "@/di/container";
import { normalizarTextoBusca, resumirFaixasAudio } from "@/domain/services/musica.service";
import { DEFAULT_CORAL_SLUG } from "@/infrastructure/config/env";
import { BottomNav } from "../shared/BottomNav";
import { TopNav } from "../shared/TopNav";

export function TelaRepertorio() {
  const [role, toggleRole] = useUserRole();
  const [dados, setDados] = useState<DadosRepertorioDto | null>(null);
  const [apresentacaoSelId, setApresentacaoSelId] = useState<string>("");
  const [busca, setBusca] = useState("");
  const [buscaMobileAberta, setBuscaMobileAberta] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [vistas, setVistas] = useState<Record<string, boolean>>({});

  useEffect(() => {
    container.listarRepertorio.execute(DEFAULT_CORAL_SLUG, true).then((res) => {
      setDados(res);
      const atual = res.apresentacoes.find((a) => a.status === "atual") ?? res.apresentacoes[0];
      if (atual) setApresentacaoSelId(atual.id);
    });
  }, []);

  function mostrarToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }

  const apresentacaoAtiva = useMemo(
    () => dados?.apresentacoes.find((a) => a.id === apresentacaoSelId) ?? null,
    [dados, apresentacaoSelId]
  );

  const musicasFiltradas = useMemo(() => {
    if (!dados) return [];
    const q = normalizarTextoBusca(busca);
    if (q) {
      return dados.musicas.filter((m) => normalizarTextoBusca(m.titulo).includes(q));
    }
    return dados.musicas.filter((m) => m.apresentacaoId === apresentacaoSelId);
  }, [dados, busca, apresentacaoSelId]);

  return (
    <div className="min-h-screen bg-[#F8F1E6] pb-20 md:pb-10">
      <header className="bg-[#1F5236] text-white">
        <div className="max-w-6xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Menu className="w-5 h-5 text-white/90" aria-hidden="true" />
            <h1 className="font-serif-hero text-xl md:text-2xl font-bold">Repertório</h1>
          </div>

          <div className="flex items-center gap-2.5">
            <TopNav active="repertorio" role={role} />
            <button
              type="button"
              onClick={toggleRole}
              className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors whitespace-nowrap"
            >
              {role === "regente" ? "Modo coralista" : "Modo regente"}
            </button>
            <button
              type="button"
              aria-label="Abrir busca"
              onClick={() => setBuscaMobileAberta((v) => !v)}
              className="md:hidden p-2 rounded-full hover:bg-white/10"
            >
              <Search className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 md:px-8 py-5 space-y-4">
        <div className={`${buscaMobileAberta ? "block" : "hidden"} md:block`}>
          <div className="relative">
            <Search className="w-4 h-4 text-[#6B5B4B] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Buscar música"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar música..."
              className="w-full rounded-full bg-white border border-[#EADDCB] pl-10 pr-10 py-2.5 text-sm text-[#2B2118] placeholder:text-[#6B5B4B] focus:outline-none focus:ring-2 focus:ring-[#1F5236]"
            />
            {busca && (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => setBusca("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B5B4B] p-1"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {dados && !busca && (
          <div className="flex flex-wrap items-center gap-2">
            {dados.apresentacoes.map((ap) => {
              const selecionada = ap.id === apresentacaoSelId;
              return (
                <button
                  key={ap.id}
                  type="button"
                  onClick={() => setApresentacaoSelId(ap.id)}
                  className={`px-4 py-2 rounded-full text-xs md:text-sm font-bold transition-colors ${
                    selecionada
                      ? "bg-[#1F5236] text-white"
                      : "bg-[#F1E6D6] text-[#2B2118] hover:bg-[#EADDCB]"
                  }`}
                >
                  {ap.nome}
                  {ap.status === "passado" ? " (Passada)" : ""}
                </button>
              );
            })}
          </div>
        )}

        {apresentacaoAtiva?.status === "passado" && apresentacaoAtiva.driveUrl && !busca && (
          <div className="coral-card p-3.5 flex flex-wrap items-center justify-between gap-2 bg-[#FCF8F2]">
            <p className="text-xs font-semibold text-[#6B5B4B]">
              Apresentação anterior · download individual sob demanda
            </p>
            <a
              href={apresentacaoAtiva.driveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1F5236] hover:underline"
            >
              Abrir pasta no Google Drive
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}

        {!dados ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="coral-music-card h-20 animate-pulse" />
            <div className="coral-music-card h-20 animate-pulse" />
          </div>
        ) : musicasFiltradas.length === 0 ? (
          <div className="coral-card p-8 text-center space-y-3">
            <p className="font-bold text-sm text-[#2B2118]">Nenhuma música encontrada</p>
            {busca && (
              <button
                type="button"
                onClick={() => setBusca("")}
                className="px-4 py-2 rounded-full bg-[#1F5236] text-white text-xs font-bold"
              >
                Limpar busca
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {musicasFiltradas.map((m, idx) => {
              const mostrarNovo = idx === 0 && !vistas[m.id];
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setVistas((prev) => ({ ...prev, [m.id]: true }));
                    mostrarToast("Tela de estudo em breve");
                  }}
                  className="coral-music-card p-4 text-left flex items-center justify-between gap-3 relative hover:brightness-[0.99] transition"
                >
                  {mostrarNovo && (
                    <span className="absolute -top-2 right-3 bg-[#E07B2C] text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                      Novo
                    </span>
                  )}
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#E5EFE8] flex items-center justify-center shrink-0">
                      <Music className="w-4 h-4 text-[#1F5236]" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-sm md:text-base text-[#2B2118] truncate">
                        {m.titulo}
                      </p>
                      <p className="text-xs text-[#6B5B4B] truncate">
                        {resumirFaixasAudio(m.arquivos)}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#6B5B4B] shrink-0" />
                </button>
              );
            })}
          </div>
        )}
      </main>

      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-50 bg-[#1F5236] text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-lg">
          {toast}
        </div>
      )}

      <BottomNav active="repertorio" role={role} />
    </div>
  );
}
