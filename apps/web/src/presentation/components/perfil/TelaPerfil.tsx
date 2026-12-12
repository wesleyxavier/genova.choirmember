"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, LogOut, Music, Trophy, User } from "lucide-react";
import { useCoralistaPrefs } from "@/application/hooks/use-coralista-prefs";
import { useUserRole } from "@/application/hooks/use-user-role";
import { container } from "@/di/container";
import { NAIPES, type Naipe } from "@/domain/constants/choir.constants";
import type { Coral } from "@/domain/entities/coral";
import { DEFAULT_CORAL_SLUG } from "@/infrastructure/config/env";
import { BottomNav } from "../shared/BottomNav";
import { TopNav } from "../shared/TopNav";

export function TelaPerfil() {
  const router = useRouter();
  const [role, toggleRole] = useUserRole();
  const { naipePadrao, acessoLiberado, modoDesafio, setNaipePadrao, setModoDesafio, limparAcesso } =
    useCoralistaPrefs();
  const [coral, setCoral] = useState<Coral | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    container.coralRepo
      .obterPorSlug(DEFAULT_CORAL_SLUG)
      .then((c) => {
        if (c) setCoral(c);
      })
      .catch(() => {
        // Fallback padrão
      });
  }, []);

  function mostrarToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2400);
  }

  function escolherNaipe(naipe: Naipe) {
    setNaipePadrao(naipe);
    mostrarToast(`Naipe padrão alterado para ${naipe}`);
  }

  function alternarModoDesafio() {
    const proximo = !modoDesafio;
    setModoDesafio(proximo);
    mostrarToast(proximo ? "Modo desafio ativado" : "Modo desafio desativado");
  }

  function sairOuTrocarCodigo() {
    limparAcesso();
    router.push("/acesso");
  }

  return (
    <div className="min-h-screen bg-[#F7F2EC] pb-24 md:pb-10">
      <header className="bg-[#265E40] text-white border-b-4 border-[#173F29]">
        <div className="max-w-6xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <User className="w-5 h-5 text-[#D69E2E]" aria-hidden="true" />
            <h1 className="font-serif-hero text-xl md:text-2xl font-bold">Meu perfil</h1>
          </div>

          <div className="flex items-center gap-2.5">
            <TopNav active="perfil" role={role} />
            <button
              type="button"
              onClick={toggleRole}
              className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors whitespace-nowrap"
            >
              {role === "regente" ? "Modo coralista" : "Modo regente"}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 md:px-6 py-6 space-y-5">
        <section className="rounded-3xl bg-white border-2 border-[#EADDCB] border-b-4 p-5 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#265E40] text-white flex items-center justify-center shrink-0">
              <Music className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-[#B95738]">
                Coral atual
              </p>
              <h2 className="font-serif-hero text-xl font-bold text-[#241B17] truncate">
                {coral?.nome ?? "Coral Jardim Alvorada"}
              </h2>
              <p className="text-xs text-[#6B5B4B]">
                {coral?.igreja ?? "IPB do Jardim Alvorada"} ·{" "}
                {acessoLiberado ? "Acesso liberado neste aparelho" : "Visitando sem código salvo"}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-3xl bg-white border-2 border-[#EADDCB] border-b-4 p-5 space-y-3">
          <div>
            <h2 className="font-serif-hero text-lg font-bold text-[#241B17]">Naipe padrão</h2>
            <p className="text-xs text-[#6B5B4B]">
              As músicas abrem direto no áudio do seu naipe quando disponível.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {NAIPES.map((item) => {
              const ativo = naipePadrao === item;
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={ativo}
                  onClick={() => escolherNaipe(item)}
                  className={`min-h-[48px] rounded-2xl px-4 py-3 text-sm font-extrabold border-2 flex items-center justify-between transition-colors ${
                    ativo
                      ? "bg-[#265E40] text-white border-[#D69E2E]"
                      : "bg-[#F7F2EC] text-[#241B17] border-[#EADDCB] hover:bg-[#F1E6D6]"
                  }`}
                >
                  <span>{item}</span>
                  {ativo && <Check className="w-4 h-4 text-[#D69E2E]" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </section>

        <section className="rounded-3xl bg-white border-2 border-[#EADDCB] border-b-4 p-5 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#F8E2C2] flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 text-[#B95738]" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-serif-hero text-lg font-bold text-[#241B17]">Modo desafio</h2>
              <p className="text-xs text-[#6B5B4B]">
                Ativa trilha de estudo, ofensiva e XP quando disponível (Etapa 4).
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={modoDesafio}
            aria-label="Alternar Modo desafio"
            onClick={alternarModoDesafio}
            className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer rounded-full border-2 transition-colors ${
              modoDesafio ? "bg-[#265E40] border-[#D69E2E]" : "bg-[#EADDCB] border-[#C7A693]"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
                modoDesafio ? "translate-x-6" : "translate-x-0.5"
              }`}
            />
          </button>
        </section>

        <section className="rounded-3xl bg-white border-2 border-[#EADDCB] border-b-4 p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-[#241B17]">Código de acesso</h2>
            <p className="text-xs text-[#6B5B4B]">
              Troque o código do coral ou encerre o acesso neste aparelho.
            </p>
          </div>
          <button
            type="button"
            onClick={sairOuTrocarCodigo}
            className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#B95738] hover:brightness-95 text-white font-extrabold text-xs flex items-center gap-2 border-b-4 border-[#8A3B22]"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Sair / trocar código</span>
          </button>
        </section>
      </main>

      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-50 bg-[#265E40] text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-lg">
          {toast}
        </div>
      )}

      <BottomNav active="perfil" role={role} />
    </div>
  );
}
