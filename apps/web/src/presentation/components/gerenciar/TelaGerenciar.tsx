"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  Eye,
  FileText,
  Folder,
  Music,
  Pause,
  Play,
  Plus,
  Trash2,
  User,
} from "lucide-react";
import { useUserRole } from "@/application/hooks/use-user-role";
import { container } from "@/di/container";
import { ROTULOS_AUDIO, type RotuloAudio, type StatusApresentacao } from "@/domain/constants/choir.constants";
import type { Apresentacao, Coral, Musica } from "@/domain/entities/coral";
import { DomainError } from "@/domain/errors/domain.error";
import { calcularSituacaoMusica, formatarTamanhoArquivo } from "@/domain/services/musica.service";
import { DEFAULT_CORAL_SLUG } from "@/infrastructure/config/env";
import { BottomNav } from "../shared/BottomNav";
import { TopNav } from "../shared/TopNav";

export function TelaGerenciar() {
  const [role, toggleRole] = useUserRole();
  const [coral, setCoral] = useState<Coral | null>(null);
  const [apresentacoes, setApresentacoes] = useState<Apresentacao[]>([]);
  const [musicas, setMusicas] = useState<Musica[]>([]);
  const [musicaSel, setMusicaSel] = useState<Musica | null>(null);
  const [modoNovaMusica, setModoNovaMusica] = useState(false);

  const [titulo, setTitulo] = useState("");
  const [apresentacaoId, setApresentacaoId] = useState("");
  const [observacao, setObservacao] = useState("");

  const [modalApresentacao, setModalApresentacao] = useState(false);
  const [novaApNome, setNovaApNome] = useState("");
  const [novaApStatus, setNovaApStatus] = useState<StatusApresentacao>("atual");
  const [novaApDrive, setNovaApDrive] = useState("");

  const [confirmarExclusao, setConfirmarExclusao] = useState(false);
  const [tocandoKey, setTocandoKey] = useState<string | null>(null);
  const [audioEl, setAudioEl] = useState<HTMLAudioElement | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const mostrarToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }, []);

  const carregar = useCallback(async (selecionarId?: string) => {
    const res = await container.listarRepertorio.execute(DEFAULT_CORAL_SLUG, false);
    setCoral(res.coral);
    setApresentacoes(res.apresentacoes);
    setMusicas(res.musicas);

    const alvo =
      (selecionarId ? res.musicas.find((m) => m.id === selecionarId) : null) ??
      res.musicas[0] ??
      null;
    if (alvo) {
      setMusicaSel(alvo);
      setTitulo(alvo.titulo);
      setApresentacaoId(alvo.apresentacaoId);
      setObservacao(alvo.observacao ?? "");
      setModoNovaMusica(false);
    } else if (res.apresentacoes[0]) {
      setApresentacaoId(res.apresentacoes[0].id);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const id = params.get("musica") ?? undefined;
      const novo = params.get("novo") === "1";
      carregar(id).then(() => {
        if (novo) {
          setModoNovaMusica(true);
          setMusicaSel(null);
          setTitulo("");
          setObservacao("");
        }
      });
    } else {
      carregar();
    }
  }, [carregar]);

  function selecionarMusica(m: Musica) {
    setMusicaSel(m);
    setModoNovaMusica(false);
    setTitulo(m.titulo);
    setApresentacaoId(m.apresentacaoId);
    setObservacao(m.observacao ?? "");
    setErro(null);
    setConfirmarExclusao(false);
  }

  function iniciarNovaMusica() {
    setMusicaSel(null);
    setModoNovaMusica(true);
    setTitulo("");
    setObservacao("");
    setApresentacaoId(apresentacoes[0]?.id ?? "");
    setErro(null);
    setConfirmarExclusao(false);
  }

  async function handleSalvarMusica(e: React.FormEvent) {
    e.preventDefault();
    if (!coral) return;
    setErro(null);
    try {
      const salva = await container.salvarMusica.execute({
        id: musicaSel?.id,
        coralId: coral.id,
        apresentacaoId,
        titulo,
        observacao: observacao || null,
        publicada: true,
      });
      await carregar(salva.id);
      mostrarToast("Alterações salvas");
    } catch (err) {
      setErro(err instanceof DomainError ? err.message : "Erro ao salvar música.");
    }
  }

  async function handleUploadArquivo(
    tipo: "pdf" | "audio",
    rotulo: "PDF" | RotuloAudio,
    file: File | undefined
  ) {
    if (!file || !musicaSel) return;
    setErro(null);
    try {
      await container.uploadArquivo.execute({
        musicaId: musicaSel.id,
        tipo,
        rotulo,
        file,
        nomeArquivo: file.name,
      });
      await carregar(musicaSel.id);
      mostrarToast(`${rotulo} salvo no IndexedDB`);
    } catch (err) {
      setErro(err instanceof DomainError ? err.message : "Erro no upload.");
    }
  }

  async function handleVisualizarOuBaixar(storageKey: string, nome: string, baixar: boolean) {
    const blob = await container.arquivoStorage.read(storageKey);
    if (!blob) {
      mostrarToast("Arquivo de exemplo (sem blob local)");
      return;
    }
    const url = URL.createObjectURL(blob);
    if (baixar) {
      const a = document.createElement("a");
      a.href = url;
      a.download = nome;
      a.click();
    } else {
      window.open(url, "_blank", "noopener");
    }
  }

  async function handlePlayAudio(storageKey: string) {
    if (tocandoKey === storageKey && audioEl) {
      audioEl.pause();
      setTocandoKey(null);
      return;
    }
    audioEl?.pause();
    const blob = await container.arquivoStorage.read(storageKey);
    if (!blob) {
      mostrarToast("Suba um áudio para reproduzir");
      return;
    }
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.onended = () => setTocandoKey(null);
    await audio.play();
    setAudioEl(audio);
    setTocandoKey(storageKey);
  }

  async function handleExcluirPermanente() {
    if (!musicaSel) return;
    await container.excluirMusicaPermanente.execute(musicaSel.id);
    setConfirmarExclusao(false);
    await carregar();
    mostrarToast("Música excluída permanentemente");
  }

  async function handleCriarApresentacao(e: React.FormEvent) {
    e.preventDefault();
    if (!coral) return;
    setErro(null);
    try {
      const criada = await container.salvarApresentacao.execute({
        coralId: coral.id,
        nome: novaApNome,
        status: novaApStatus,
        driveUrl: novaApDrive || null,
      });
      setModalApresentacao(false);
      setNovaApNome("");
      setNovaApDrive("");
      await carregar(musicaSel?.id);
      setApresentacaoId(criada.id);
      mostrarToast("Apresentação salva");
    } catch (err) {
      setErro(err instanceof DomainError ? err.message : "Erro ao salvar apresentação.");
    }
  }

  if (role !== "regente") {
    return (
      <div className="min-h-screen bg-[#F8F1E6] flex items-center justify-center p-6">
        <div className="coral-card p-6 text-center max-w-md space-y-2">
          <p className="font-bold text-base text-[#2B2118]">Área restrita ao Regente</p>
          <p className="text-xs text-[#6B5B4B]">
            Defina <code>NEXT_PUBLIC_USER_ROLE=regente</code> para gerenciar o repertório.
          </p>
        </div>
      </div>
    );
  }

  const pdfAtivo = musicaSel?.arquivos.find((a) => a.tipo === "pdf" && a.ativo) ?? null;

  return (
    <div className="min-h-screen bg-[#F8F1E6] pb-20 md:pb-10">
      <header className="bg-[#1F5236] text-white">
        <div className="max-w-6xl mx-auto px-4 md:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#E8913A] text-[#2B2118] flex items-center justify-center shrink-0">
              <Music className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-serif-hero text-lg md:text-xl font-bold leading-tight">
                {coral?.nome ?? "Coral Jardim Alvorada"}
              </h1>
              <p className="text-xs text-white/75">Painel do Regente</p>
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

      <main className="max-w-6xl mx-auto px-4 md:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Coluna Esquerda: Acordeão de Apresentações */}
        <section className="lg:col-span-5 coral-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif-hero text-xl font-bold text-[#2B2118]">Repertório</h2>
            <button
              type="button"
              onClick={iniciarNovaMusica}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#E07B2C] text-white text-xs font-bold px-3.5 py-2 hover:brightness-95"
            >
              <Plus className="w-4 h-4" />
              Nova música
            </button>
          </div>

          <div className="space-y-3">
            {apresentacoes.map((ap) => {
              const lista = musicas.filter((m) => m.apresentacaoId === ap.id);
              return (
                <div key={ap.id} className="rounded-2xl border border-[#EADDCB] bg-[#FCF8F2] p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Folder className="w-4 h-4 text-[#E07B2C]" />
                      <span className="font-bold text-sm text-[#2B2118]">{ap.nome}</span>
                      <span className="text-[11px] text-[#6B5B4B]">
                        {lista.length} {lista.length === 1 ? "música" : "músicas"}
                      </span>
                    </div>
                    <ChevronDown className="w-4 h-4 text-[#6B5B4B]" />
                  </div>

                  <ul className="space-y-1">
                    {lista.map((m) => {
                      const ativa = !modoNovaMusica && musicaSel?.id === m.id;
                      const situacao = calcularSituacaoMusica(m);
                      return (
                        <li key={m.id}>
                          <button
                            type="button"
                            onClick={() => selecionarMusica(m)}
                            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs font-bold transition ${
                              ativa
                                ? "bg-[#1F5236] text-white"
                                : "hover:bg-[#F1E6D6] text-[#2B2118]"
                            }`}
                          >
                            <span className="flex items-center gap-2 truncate">
                              <Music className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{m.titulo}</span>
                            </span>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full shrink-0 ${
                                situacao === "Pronta"
                                  ? "bg-[#E5EFE8] text-[#1F5236]"
                                  : "bg-[#F8E2C2] text-[#2B2118]"
                              }`}
                            >
                              {situacao}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setModalApresentacao(true)}
            className="w-full py-2.5 rounded-full border border-[#EADDCB] text-xs font-bold text-[#2B2118] hover:bg-[#F1E6D6] flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Nova apresentação
          </button>
        </section>

        {/* Coluna Direita: Editar / Nova Música */}
        <section className="lg:col-span-7 coral-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif-hero text-xl font-bold text-[#2B2118]">
              {modoNovaMusica ? "Nova música" : "Editar música"}
            </h2>
            {musicaSel && (
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard?.writeText(
                    `${window.location.origin}/repertorio?musica=${musicaSel.id}`
                  );
                  mostrarToast("Link da música copiado");
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#EADDCB] text-xs font-bold text-[#2B2118] hover:bg-[#F1E6D6]"
              >
                <Copy className="w-3.5 h-3.5" />
                Copiar link da música
              </button>
            )}
          </div>

          {erro && (
            <div className="rounded-xl bg-[#B83B35]/10 border border-[#B83B35]/30 p-3 text-xs font-bold text-[#B83B35]">
              {erro}
            </div>
          )}

          <form onSubmit={handleSalvarMusica} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label htmlFor="titulo-musica" className="block text-xs font-bold text-[#2B2118] mb-1">
                  Título *
                </label>
                <input
                  id="titulo-musica"
                  type="text"
                  required
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  className="w-full rounded-xl border border-[#EADDCB] bg-white px-3 py-2 text-sm text-[#2B2118]"
                />
              </div>
              <div>
                <label htmlFor="apresentacao-musica" className="block text-xs font-bold text-[#2B2118] mb-1">
                  Apresentação *
                </label>
                <select
                  id="apresentacao-musica"
                  value={apresentacaoId}
                  onChange={(e) => setApresentacaoId(e.target.value)}
                  className="w-full rounded-xl border border-[#EADDCB] bg-white px-3 py-2 text-sm text-[#2B2118]"
                >
                  {apresentacoes.map((ap) => (
                    <option key={ap.id} value={ap.id}>
                      {ap.nome} ({ap.status})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="obs-musica" className="block text-xs font-bold text-[#2B2118] mb-1">
                Observação para o coral (opcional)
              </label>
              <textarea
                id="obs-musica"
                rows={2}
                maxLength={200}
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                className="w-full rounded-xl border border-[#EADDCB] bg-white px-3 py-2 text-sm text-[#2B2118]"
              />
            </div>

            {musicaSel && (
              <>
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#2B2118]">Letra / partitura (PDF)</p>
                  <div className="rounded-xl border border-[#EADDCB] bg-[#F8F1E6] p-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <FileText className="w-4 h-4 text-[#B83B35]" />
                      <span className="font-bold text-[#2B2118]">
                        {pdfAtivo
                          ? `${pdfAtivo.nomeArquivo} (${formatarTamanhoArquivo(pdfAtivo.tamanhoBytes)})`
                          : "Nenhum PDF enviado"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {pdfAtivo && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              handleVisualizarOuBaixar(pdfAtivo.storageKey, pdfAtivo.nomeArquivo, false)
                            }
                            className="px-3 py-1 rounded-full border border-[#EADDCB] bg-white text-xs font-bold text-[#2B2118]"
                          >
                            <Eye className="w-3.5 h-3.5 inline mr-1" />
                            Visualizar
                          </button>
                          <button
                            type="button"
                            aria-label="Baixar PDF"
                            onClick={() =>
                              handleVisualizarOuBaixar(pdfAtivo.storageKey, pdfAtivo.nomeArquivo, true)
                            }
                            className="p-1.5 rounded-full border border-[#EADDCB] bg-white text-[#2B2118]"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      <label className="px-3 py-1 rounded-full border border-[#EADDCB] bg-white text-xs font-bold text-[#2B2118] cursor-pointer hover:bg-[#F1E6D6]">
                        Substituir
                        <input
                          type="file"
                          accept="application/pdf"
                          className="hidden"
                          onChange={(e) => handleUploadArquivo("pdf", "PDF", e.target.files?.[0])}
                        />
                      </label>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#2B2118]">Faixas de áudio</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {ROTULOS_AUDIO.map((rotulo) => {
                      const arq = musicaSel.arquivos.find((a) => a.rotulo === rotulo && a.ativo);
                      const tocando = arq && tocandoKey === arq.storageKey;
                      return (
                        <div
                          key={rotulo}
                          className="rounded-xl border border-[#EADDCB] bg-[#F8F1E6] p-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <button
                              type="button"
                              aria-label={`Tocar ${rotulo}`}
                              onClick={() => arq && handlePlayAudio(arq.storageKey)}
                              disabled={!arq}
                              className="w-8 h-8 rounded-full bg-[#1F5236] text-white flex items-center justify-center shrink-0 disabled:opacity-40"
                            >
                              {tocando ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                            </button>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#2B2118]">{rotulo}</p>
                              <p className="text-[11px] text-[#6B5B4B] truncate">
                                {arq
                                  ? `${arq.nomeArquivo} (${formatarTamanhoArquivo(arq.tamanhoBytes)})`
                                  : "Não enviado"}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <label className="px-2.5 py-1 rounded-full border border-[#EADDCB] bg-white text-[11px] font-bold text-[#2B2118] cursor-pointer">
                              Substituir
                              <input
                                type="file"
                                accept="audio/*"
                                className="hidden"
                                onChange={(e) =>
                                  handleUploadArquivo("audio", rotulo, e.target.files?.[0])
                                }
                              />
                            </label>
                            {arq && (
                              <button
                                type="button"
                                aria-label={`Baixar ${rotulo}`}
                                onClick={() =>
                                  handleVisualizarOuBaixar(arq.storageKey, arq.nomeArquivo, true)
                                }
                                className="p-1.5 rounded-full border border-[#EADDCB] bg-white text-[#2B2118]"
                              >
                                <Download className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#EADDCB]">
              {musicaSel ? (
                confirmarExclusao ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#B83B35]">Excluir definitivamente?</span>
                    <button
                      type="button"
                      onClick={handleExcluirPermanente}
                      className="px-3 py-1.5 rounded-full bg-[#B83B35] text-white text-xs font-bold"
                    >
                      Confirmar exclusão
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmarExclusao(false)}
                      className="px-3 py-1.5 rounded-full border border-[#EADDCB] text-xs font-bold"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmarExclusao(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#B83B35]/40 text-xs font-bold text-[#B83B35] hover:bg-[#B83B35]/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Excluir
                  </button>
                )
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => (musicaSel ? selecionarMusica(musicaSel) : iniciarNovaMusica())}
                  className="px-4 py-2 rounded-full border border-[#EADDCB] text-xs font-bold text-[#2B2118]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#1F5236] text-white text-xs font-bold hover:bg-[#173F29]"
                >
                  <Check className="w-4 h-4" />
                  Salvar alterações
                </button>
              </div>
            </div>
          </form>
        </section>
      </main>

      {modalApresentacao && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form onSubmit={handleCriarApresentacao} className="coral-card p-5 w-full max-w-md space-y-3">
            <h3 className="font-serif-hero text-lg font-bold text-[#2B2118]">Nova apresentação</h3>
            <div>
              <label htmlFor="ap-nome" className="block text-xs font-bold mb-1">
                Nome *
              </label>
              <input
                id="ap-nome"
                type="text"
                required
                value={novaApNome}
                onChange={(e) => setNovaApNome(e.target.value)}
                placeholder="Ex.: Cantata de Páscoa"
                className="w-full rounded-xl border border-[#EADDCB] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="ap-status" className="block text-xs font-bold mb-1">
                Status
              </label>
              <select
                id="ap-status"
                value={novaApStatus}
                onChange={(e) => setNovaApStatus(e.target.value as StatusApresentacao)}
                className="w-full rounded-xl border border-[#EADDCB] bg-white px-3 py-2 text-sm"
              >
                <option value="atual">Próxima apresentação (atual)</option>
                <option value="passado">Apresentação passada (passado)</option>
              </select>
            </div>
            <div>
              <label htmlFor="ap-drive" className="block text-xs font-bold mb-1">
                Link Google Drive (opcional)
              </label>
              <input
                id="ap-drive"
                type="url"
                value={novaApDrive}
                onChange={(e) => setNovaApDrive(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="w-full rounded-xl border border-[#EADDCB] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalApresentacao(false)}
                className="px-4 py-2 rounded-full border border-[#EADDCB] text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[#1F5236] text-white text-xs font-bold"
              >
                Salvar apresentação
              </button>
            </div>
          </form>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-50 bg-[#1F5236] text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-lg">
          {toast}
        </div>
      )}

      <BottomNav active="gerenciar" role={role} />
    </div>
  );
}
