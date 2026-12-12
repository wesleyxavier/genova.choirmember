"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, Lock, Music } from "lucide-react";
import { useCoralistaPrefs } from "@/application/hooks/use-coralista-prefs";
import { container } from "@/di/container";
import { NAIPES, type Naipe } from "@/domain/constants/choir.constants";
import type { Coral } from "@/domain/entities/coral";
import {
  normalizarCodigoCoral,
  obterSegundosRestantesBloqueio,
  registrarTentativaCodigo,
  validarCodigoCoral,
  type EstadoTentativasCodigo,
} from "@/domain/services/acesso.service";
import { DEFAULT_CORAL_SLUG } from "@/infrastructure/config/env";

const CODIGO_PADRAO_FALLBACK = "ALVORADA";

export function TelaAcesso() {
  const router = useRouter();
  const { naipePadrao, salvarAcesso } = useCoralistaPrefs();

  const [coral, setCoral] = useState<Coral | null>(null);
  const [codigo, setCodigo] = useState("");
  const [naipe, setNaipe] = useState<Naipe>(naipePadrao);
  const [erro, setErro] = useState<string | null>(null);
  const [tentativas, setTentativas] = useState<EstadoTentativasCodigo>({
    falhasConsecutivas: 0,
    bloqueadoAteMs: null,
  });
  const [segundosRestantes, setSegundosRestantes] = useState(0);

  useEffect(() => {
    setNaipe(naipePadrao);
  }, [naipePadrao]);

  useEffect(() => {
    container.coralRepo
      .obterPorSlug(DEFAULT_CORAL_SLUG)
      .then((c) => {
        if (c) setCoral(c);
      })
      .catch(() => {
        // Fallback para dados padrão locais
      });
  }, []);

  useEffect(() => {
    if (tentativas.bloqueadoAteMs === null) {
      setSegundosRestantes(0);
      return;
    }

    const atualizar = () => {
      const rest = obterSegundosRestantesBloqueio(tentativas.bloqueadoAteMs, Date.now());
      setSegundosRestantes(rest);
      if (rest === 0) {
        setTentativas({ falhasConsecutivas: 0, bloqueadoAteMs: null });
        setErro(null);
      }
    };

    atualizar();
    const timer = window.setInterval(atualizar, 1000);
    return () => window.clearInterval(timer);
  }, [tentativas.bloqueadoAteMs]);

  const bloqueado = segundosRestantes > 0;
  const codigoEsperado = coral?.codigoAcesso ?? CODIGO_PADRAO_FALLBACK;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (bloqueado || normalizarCodigoCoral(codigo).length === 0) return;

    const agora = Date.now();
    const valido = validarCodigoCoral(codigo, codigoEsperado);
    const proximoEstado = registrarTentativaCodigo(tentativas, valido, agora);
    setTentativas(proximoEstado);

    if (!valido) {
      const rest = obterSegundosRestantesBloqueio(proximoEstado.bloqueadoAteMs, agora);
      if (rest > 0) {
        setSegundosRestantes(rest);
        setErro(`Muitas tentativas. Aguarde ${rest}s para tentar novamente.`);
      } else {
        setErro("Código do coral incorreto. Confira com seu regente e tente novamente.");
      }
      return;
    }

    setErro(null);
    window.localStorage.setItem("choirmember_view_role", "coralista");
    window.dispatchEvent(new Event("choirmember-role-change"));
    salvarAcesso(naipe);

    const destino =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("destino")
        : null;
    router.push(destino || "/repertorio");
  }

  function entrarComoRegente() {
    window.localStorage.setItem("choirmember_view_role", "regente");
    window.dispatchEvent(new Event("choirmember-role-change"));
    router.push("/gerenciar");
  }

  return (
    <div className="min-h-screen bg-[#F7F2EC] flex flex-col justify-between px-4 py-6 md:py-10">
      <div className="max-w-md w-full mx-auto space-y-5">
        <header className="rounded-3xl bg-[#265E40] text-white p-6 border-b-4 border-[#173F29] text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#D69E2E] text-[#173F29] flex items-center justify-center mx-auto">
            <Music className="w-6 h-6" aria-hidden="true" />
          </div>
          <p className="text-xs font-bold uppercase tracking-wider text-white/80">
            {coral?.igreja ?? "IPB do Jardim Alvorada"}
          </p>
          <h1 className="font-serif-hero text-2xl md:text-3xl font-bold">
            {coral?.nome ?? "Coral Jardim Alvorada"}
          </h1>
          <p className="text-xs md:text-sm text-white/85">
            Partiu ensaiar? Entre com o código do coral e escolha seu naipe.
          </p>
        </header>

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl bg-white border-2 border-[#EADDCB] border-b-4 p-5 md:p-6 space-y-5"
        >
          <div className="space-y-2">
            <label
              htmlFor="codigo-coral"
              className="flex items-center gap-2 text-sm font-bold text-[#241B17]"
            >
              <KeyRound className="w-4 h-4 text-[#B95738]" aria-hidden="true" />
              Código do coral
            </label>
            <input
              id="codigo-coral"
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              placeholder="Ex.: ALVORADA"
              aria-invalid={erro ? "true" : "false"}
              className="w-full rounded-2xl bg-[#F7F2EC] border-2 border-[#EADDCB] px-4 py-3 font-mono-code text-base font-bold text-[#241B17] placeholder:text-[#6B5B4B]/60 focus:outline-none focus:border-[#265E40]"
            />
            {erro && (
              <p role="alert" className="text-xs font-bold text-[#B83B35] flex items-center gap-1.5">
                {bloqueado && <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                <span>
                  {bloqueado
                    ? `Muitas tentativas. Aguarde ${segundosRestantes}s para tentar novamente.`
                    : erro}
                </span>
              </p>
            )}
          </div>

          <fieldset className="space-y-2.5">
            <legend className="text-sm font-bold text-[#241B17]">Qual é o seu naipe?</legend>
            <div className="grid grid-cols-2 gap-2.5">
              {NAIPES.map((item) => {
                const selecionado = naipe === item;
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={selecionado}
                    onClick={() => setNaipe(item)}
                    className={`min-h-[48px] rounded-2xl px-4 py-3 text-sm font-extrabold transition-colors border-2 ${
                      selecionado
                        ? "bg-[#265E40] text-white border-[#D69E2E]"
                        : "bg-[#F7F2EC] text-[#241B17] border-[#EADDCB] hover:bg-[#F1E6D6]"
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <button
            type="submit"
            disabled={bloqueado || normalizarCodigoCoral(codigo).length === 0}
            className="w-full min-h-[48px] rounded-full bg-[#D69E2E] hover:brightness-95 disabled:opacity-50 disabled:cursor-not-allowed text-[#241B17] font-extrabold text-base px-6 py-3 border-b-4 border-[#A87A1E] flex items-center justify-center gap-2 transition"
          >
            <span>{bloqueado ? `Bloqueado (${segundosRestantes}s)` : "Bora estudar"}</span>
            {!bloqueado && <ArrowRight className="w-5 h-5" aria-hidden="true" />}
          </button>
        </form>

        <div className="text-center">
          <button
            type="button"
            onClick={entrarComoRegente}
            className="text-xs font-bold text-[#B95738] hover:underline py-2 px-3"
          >
            Sou regente — entrar no modo regente
          </button>
        </div>
      </div>

      <footer className="text-center text-[11px] text-[#6B5B4B] mt-6">
        Kit de Ensaio do Coral · IPB do Jardim Alvorada
      </footer>
    </div>
  );
}
