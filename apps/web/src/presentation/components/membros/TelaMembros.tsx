"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Copy, Mail, ShieldCheck, Trash2, User, UserPlus, Users } from "lucide-react";
import { useUserRole } from "@/application/hooks/use-user-role";
import { container } from "@/di/container";
import { NAIPES } from "@/domain/constants/choir.constants";
import type { Coral } from "@/domain/entities/coral";
import type { MembroCoral, PapelMembro } from "@/domain/entities/membro";
import { DomainError } from "@/domain/errors/domain.error";
import {
  gerarMensagemConviteWhatsapp,
  parsearEmailsConvite,
  podeAlterarOuRemoverMembro,
} from "@/domain/services/regente.service";
import { DEFAULT_CORAL_SLUG } from "@/infrastructure/config/env";
import { BottomNav } from "../shared/BottomNav";
import { TopNav } from "../shared/TopNav";

type FiltroMembros = "Todos" | "Convidados" | (typeof NAIPES)[number];

const FILTROS: FiltroMembros[] = ["Todos", "Convidados", ...NAIPES];

export function TelaMembros() {
  const [role, toggleRole] = useUserRole();
  const [coral, setCoral] = useState<Coral | null>(null);
  const [membros, setMembros] = useState<MembroCoral[]>([]);
  const [filtro, setFiltro] = useState<FiltroMembros>("Todos");

  const [textoEmails, setTextoEmails] = useState("");
  const [papelConvite, setPapelConvite] = useState<PapelMembro>("coralista");
  const [mensagemWhatsapp, setMensagemWhatsapp] = useState<string | null>(null);

  const [erro, setErro] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const mostrarToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }, []);

  const carregar = useCallback(async () => {
    const coralAtual = await container.coralRepo.obterPorSlug(DEFAULT_CORAL_SLUG);
    if (!coralAtual) return;
    setCoral(coralAtual);
    const lista = await container.membroRepo.listarPorCoral(coralAtual.id);
    setMembros(lista);
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const membrosFiltrados = useMemo(() => {
    if (filtro === "Todos") return membros;
    if (filtro === "Convidados") return membros.filter((m) => m.status === "convidado");
    return membros.filter((m) => m.naipe === filtro);
  }, [membros, filtro]);

  async function handleConvidar(e: React.FormEvent) {
    e.preventDefault();
    if (!coral) return;
    setErro(null);

    const { validos, invalidos } = parsearEmailsConvite(textoEmails);
    if (invalidos.length > 0) {
      setErro(`E-mails inválidos: ${invalidos.join(", ")}`);
      return;
    }
    if (validos.length === 0) {
      setErro("Informe ao menos um e-mail Google válido.");
      return;
    }

    const existentesSet = new Set(membros.map((m) => m.email.toLowerCase()));
    const duplicados = validos.filter((email) => existentesSet.has(email));
    const novos = validos.filter((email) => !existentesSet.has(email));

    if (novos.length === 0) {
      setErro(`E-mail(s) já cadastrado(s): ${duplicados.join(", ")}`);
      return;
    }

    try {
      for (const email of novos) {
        await container.membroRepo.convidar({
          coralId: coral.id,
          email,
          papel: papelConvite,
        });
      }

      await carregar();
      setTextoEmails("");
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      setMensagemWhatsapp(gerarMensagemConviteWhatsapp(coral.nome, `${origin}/acesso`));

      if (duplicados.length > 0) {
        setErro(`Já cadastrados (ignorados): ${duplicados.join(", ")}`);
      }
      mostrarToast(
        novos.length === 1 ? "Convite criado com sucesso" : `${novos.length} convites criados`
      );
    } catch (err) {
      setErro(err instanceof DomainError ? err.message : "Erro ao enviar convites.");
    }
  }

  async function handleAlterarPapel(membroId: string, novoPapel: PapelMembro) {
    setErro(null);
    if (!podeAlterarOuRemoverMembro(membros, membroId) && novoPapel === "coralista") {
      setErro("O último regente do coral não pode virar coralista.");
      return;
    }
    try {
      await container.membroRepo.alterarPapel(membroId, novoPapel);
      await carregar();
      mostrarToast("Papel do membro atualizado");
    } catch (err) {
      setErro(err instanceof DomainError ? err.message : "Não foi possível alterar o papel.");
    }
  }

  async function handleRemoverMembro(membro: MembroCoral) {
    setErro(null);
    if (!podeAlterarOuRemoverMembro(membros, membro.id)) {
      setErro("O último regente do coral não pode ser removido.");
      return;
    }
    try {
      await container.membroRepo.remover(membro.id);
      await carregar();
      mostrarToast(`Acesso de ${membro.nome} removido`);
    } catch (err) {
      setErro(err instanceof DomainError ? err.message : "Não foi possível remover o membro.");
    }
  }

  async function handleCopiarMensagem() {
    if (!mensagemWhatsapp) return;
    await navigator.clipboard?.writeText(mensagemWhatsapp);
    mostrarToast("Mensagem copiada");
  }

  if (role !== "regente") {
    return (
      <div className="min-h-screen bg-[#F8F1E6] flex items-center justify-center p-6">
        <div className="coral-card p-6 text-center max-w-md space-y-2">
          <p className="font-bold text-base text-[#2B2118]">Área restrita ao Regente</p>
          <p className="text-xs text-[#6B5B4B]">
            Defina <code>NEXT_PUBLIC_USER_ROLE=regente</code> para gerenciar os membros do coral.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F1E6] pb-20 md:pb-10">
      <header className="bg-[#1F5236] text-white">
        <div className="max-w-6xl mx-auto px-4 md:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#E8913A] text-[#2B2118] flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-serif-hero text-lg md:text-xl font-bold leading-tight">
                Membros do Coral
              </h1>
              <p className="text-xs text-white/75">{coral?.nome ?? "Coral Jardim Alvorada"}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <TopNav active="gerenciar" role={role} />
            <button
              type="button"
              onClick={toggleRole}
              className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors whitespace-nowrap"
            >
              {role === "regente" ? "Modo coralista" : "Modo regente"}
            </button>
            <div className="w-9 h-9 rounded-full bg-white text-[#1F5236] flex items-center justify-center">
              <User className="w-4 h-4" />
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 md:px-8 py-6 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/gerenciar"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#EADDCB] bg-[#FCF8F2] text-xs font-bold text-[#2B2118] hover:bg-[#F1E6D6]"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar ao Gerenciar
          </Link>
          <span className="text-xs font-bold text-[#6B5B4B]">
            {membros.length} {membros.length === 1 ? "membro" : "membros"}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Coluna Esquerda: Formulário de Convite + WhatsApp */}
          <section className="lg:col-span-5 coral-card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-[#E07B2C]" />
              <h2 className="font-serif-hero text-xl font-bold text-[#2B2118]">Convidar membros</h2>
            </div>

            {erro && (
              <div
                role="alert"
                className="rounded-xl bg-[#B83B35]/10 border border-[#B83B35]/30 p-3 text-xs font-bold text-[#B83B35]"
              >
                {erro}
              </div>
            )}

            <form onSubmit={handleConvidar} className="space-y-4">
              <div>
                <label htmlFor="emails-convite" className="block text-xs font-bold text-[#2B2118] mb-1">
                  E-mails Google
                </label>
                <textarea
                  id="emails-convite"
                  rows={3}
                  value={textoEmails}
                  onChange={(e) => setTextoEmails(e.target.value)}
                  placeholder="Separe por vírgula ou quebra de linha&#10;Ex.: maria@gmail.com, joao@gmail.com"
                  className="w-full rounded-xl border border-[#EADDCB] bg-white px-3 py-2 text-sm text-[#2B2118]"
                />
              </div>

              <div>
                <label htmlFor="papel-convite" className="block text-xs font-bold text-[#2B2118] mb-1">
                  Papel no coral
                </label>
                <select
                  id="papel-convite"
                  value={papelConvite}
                  onChange={(e) => setPapelConvite(e.target.value as PapelMembro)}
                  className="w-full rounded-xl border border-[#EADDCB] bg-white px-3 py-2.5 text-sm text-[#2B2118]"
                >
                  <option value="coralista">Coralista</option>
                  <option value="regente">Regente</option>
                </select>
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-[#1F5236] text-white text-sm font-bold hover:bg-[#173F29]"
              >
                <Mail className="w-4 h-4" />
                Convidar
              </button>
            </form>

            {mensagemWhatsapp && (
              <div className="rounded-2xl border border-[#EADDCB] bg-[#F8E2C2]/60 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-extrabold text-[#2B2118]">
                    Mensagem pronta para WhatsApp
                  </p>
                  <button
                    type="button"
                    onClick={handleCopiarMensagem}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1F5236] text-white text-xs font-bold hover:bg-[#173F29]"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copiar mensagem
                  </button>
                </div>
                <p className="text-xs text-[#2B2118] leading-relaxed bg-white/80 rounded-xl p-3 border border-[#EADDCB]">
                  {mensagemWhatsapp}
                </p>
              </div>
            )}
          </section>

          {/* Coluna Direita: Filtros e Lista de Membros */}
          <section className="lg:col-span-7 coral-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif-hero text-xl font-bold text-[#2B2118]">Lista de membros</h2>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtros de membros">
                {FILTROS.map((item) => {
                  const ativo = filtro === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={ativo}
                      onClick={() => setFiltro(item)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                        ativo
                          ? "bg-[#1F5236] text-white"
                          : "bg-[#F1E6D6] text-[#2B2118] hover:bg-[#E5D4BD]"
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            {membrosFiltrados.length === 0 ? (
              <div className="rounded-2xl border border-[#EADDCB] bg-[#F8F1E6] p-6 text-center text-xs text-[#6B5B4B]">
                Nenhum membro encontrado para o filtro selecionado.
              </div>
            ) : (
              <ul className="divide-y divide-[#EADDCB]">
                {membrosFiltrados.map((membro) => {
                  const podeEditar = podeAlterarOuRemoverMembro(membros, membro.id);
                  return (
                    <li
                      key={membro.id}
                      className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-[#2B2118]">{membro.nome}</span>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                              membro.status === "ativo"
                                ? "bg-[#E5EFE8] text-[#1F5236]"
                                : "bg-[#F8E2C2] text-[#2B2118]"
                            }`}
                          >
                            {membro.status === "ativo" ? "Ativo" : "Convidado"}
                          </span>
                          {membro.naipe && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#F1E6D6] text-[#2B2118]">
                              {membro.naipe}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#6B5B4B] truncate">{membro.email}</p>
                        {!podeEditar && (
                          <p className="text-[11px] font-semibold text-[#1F5236] inline-flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Último regente protegido
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          aria-label={`Papel de ${membro.nome}`}
                          value={membro.papel}
                          disabled={!podeEditar && membro.papel === "regente"}
                          title={
                            !podeEditar && membro.papel === "regente"
                              ? "O último regente não pode virar coralista"
                              : "Alterar papel"
                          }
                          onChange={(e) =>
                            handleAlterarPapel(membro.id, e.target.value as PapelMembro)
                          }
                          className="rounded-full border border-[#EADDCB] bg-white px-3 py-1.5 text-xs font-bold text-[#2B2118] disabled:opacity-55 disabled:cursor-not-allowed"
                        >
                          <option value="coralista">Coralista</option>
                          <option value="regente">Regente</option>
                        </select>

                        <button
                          type="button"
                          aria-label={`Remover ${membro.nome}`}
                          disabled={!podeEditar}
                          title={
                            !podeEditar
                              ? "O último regente não pode ser removido"
                              : "Remover acesso do membro"
                          }
                          onClick={() => handleRemoverMembro(membro)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#B83B35]/40 text-xs font-bold text-[#B83B35] hover:bg-[#B83B35]/10 disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remover
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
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
