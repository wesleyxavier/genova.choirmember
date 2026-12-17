"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Archive,
  Calendar,
  ChevronRight,
  CopyPlus,
  Edit2,
  Plus,
  RotateCcw,
  X,
} from "lucide-react";
import { useUserRole } from "@/application/hooks/use-user-role";
import type { PresentationStatus } from "@/domain/constants/choir.constants";
import type { Presentation } from "@/domain/entities/choir";
import { useI18n } from "@/i18n/use-i18n";
import {
  UnauthorizedSessionError,
  fetchPresentations,
  savePresentationApi,
} from "@/presentation/lib/api-client";
import { FeedbackBanner } from "@/presentation/components/molecules/FeedbackBanner";
import {
  CollectionEmptyState,
  ListErrorState,
  ListSkeleton,
} from "@/presentation/components/molecules/ListStateView";
import { ConductorGate } from "@/presentation/components/organisms/ConductorGate";
import { ScreenHeader } from "@/presentation/components/organisms/ScreenHeader";

type PresFilter = "all" | "preparacao" | "publicada" | "realizada" | "arquivada";

function normalizePresStatus(p: Presentation): PresFilter {
  if (p.status === "arquivada") return "arquivada";
  if (p.status === "realizada" || p.status === "past") return "realizada";
  if (p.status === "publicada" || p.status === "current" || p.published) {
    return "publicada";
  }
  return "preparacao";
}

function PresentationsContent() {
  const { t } = useI18n();
  const [role, toggleRole] = useUserRole();
  const [presentations, setPresentations] = useState<Presentation[]>([]);
  const [filter, setFilter] = useState<PresFilter>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Presentation | null>(null);
  const [formName, setFormName] = useState("");
  const [formDriveUrl, setFormDriveUrl] = useState("");
  const [formStatus, setFormStatus] = useState<PresentationStatus>("preparacao");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPresentations();
      setPresentations(res.presentations);
    } catch {
      setError(t.states.errorDescription);
    } finally {
      setLoading(false);
    }
  }, [t.states.errorDescription]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    if (filter === "all") return presentations;
    return presentations.filter((p) => normalizePresStatus(p) === filter);
  }, [presentations, filter]);

  function openNewModal() {
    setEditing(null);
    setFormName("");
    setFormDriveUrl("");
    setFormStatus("preparacao");
    setModalOpen(true);
  }

  function openEditModal(p: Presentation) {
    setEditing(p);
    setFormName(p.name);
    setFormDriveUrl(p.driveUrl ?? "");
    setFormStatus(p.status);
    setModalOpen(true);
  }

  async function handleSaveModal(e: React.FormEvent) {
    e.preventDefault();
    if (!formName.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      await savePresentationApi({
        id: editing?.id,
        name: formName.trim(),
        driveUrl: formDriveUrl.trim() || null,
        status: formStatus,
        published: formStatus === "publicada" || formStatus === "current",
        order: editing?.order ?? presentations.length + 1,
        songs: editing?.songs ?? [],
      });
      setModalOpen(false);
      await loadData();
      setFeedback({ type: "success", message: t.manage.feedbackPresentationSaved });
    } catch (err) {
      if (err instanceof UnauthorizedSessionError) {
        setFeedback({ type: "error", message: t.authPin.sessionExpiredWarning });
      } else {
        setFeedback({ type: "error", message: t.manage.feedbackError });
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDuplicate(p: Presentation) {
    try {
      await savePresentationApi({
        name: `${p.name} (cópia)`,
        status: "preparacao",
        published: false,
        driveUrl: p.driveUrl,
        order: presentations.length + 1,
        songs: p.songs ?? [],
      });
      await loadData();
    } catch (err) {
      if (err instanceof UnauthorizedSessionError) {
        setFeedback({ type: "error", message: t.authPin.sessionExpiredWarning });
      } else {
        setFeedback({ type: "error", message: t.manage.feedbackError });
      }
    }
  }

  async function handleArchiveToggle(p: Presentation) {
    const isArchived = p.status === "arquivada";
    try {
      await savePresentationApi({
        id: p.id,
        name: p.name,
        status: isArchived ? "preparacao" : "arquivada",
        published: isArchived ? false : false,
      });
      await loadData();
    } catch (err) {
      if (err instanceof UnauthorizedSessionError) {
        setFeedback({ type: "error", message: t.authPin.sessionExpiredWarning });
      } else {
        setFeedback({ type: "error", message: t.manage.feedbackError });
      }
    }
  }

  function statusBadge(p: Presentation) {
    const st = normalizePresStatus(p);
    if (st === "publicada") {
      return { label: t.presentations.statusPublished, cls: "bg-[#EAF4EE] text-[#1F6B4A]" };
    }
    if (st === "realizada") {
      return { label: t.presentations.statusDone, cls: "bg-[#EEF0EF] text-[#111827]" };
    }
    if (st === "arquivada") {
      return { label: t.presentations.statusArchived, cls: "bg-[#EEF0EF] text-[#4B5563]" };
    }
    return { label: t.presentations.statusPrep, cls: "bg-[#FEF3C7] text-[#92400E]" };
  }

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-12">
      <ScreenHeader active="presentations" role={role} onToggleRole={toggleRole} />

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#111827]">
              {t.presentations.title}
            </h1>
            <p className="text-sm text-[#4B5563] mt-0.5">
              {t.presentations.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={openNewModal}
            data-testid="new-presentation-btn"
            className="coral-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-sm"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{t.presentations.newPresentation}</span>
          </button>
        </div>

        {feedback && (
          <FeedbackBanner
            type={feedback.type}
            message={feedback.message}
            onDismiss={() => setFeedback(null)}
          />
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["all", t.presentations.filterAll],
              ["preparacao", t.presentations.filterPrep],
              ["publicada", t.presentations.filterPublished],
              ["realizada", t.presentations.filterDone],
              ["arquivada", t.presentations.filterArchived],
            ] as [PresFilter, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`min-h-[44px] rounded-full px-3.5 text-xs font-bold transition-colors ${
                filter === key
                  ? "bg-[#1F6B4A] text-white"
                  : "border border-[#E5E7E6] bg-white text-[#4B5563] hover:bg-[#EEF0EF]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {loading && <ListSkeleton count={3} />}

        {!loading && error && (
          <ListErrorState message={error} onRetry={() => void loadData()} />
        )}

        {!loading && !error && filtered.length === 0 && (
          <CollectionEmptyState
            title={t.presentations.emptyTitle}
            description={t.presentations.emptyDescription}
            action={
              <button
                type="button"
                onClick={openNewModal}
                className="coral-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-sm"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{t.presentations.newPresentation}</span>
              </button>
            }
          />
        )}

        {!loading && !error && filtered.length > 0 && (
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3" data-testid="presentations-list">
            {filtered.map((pres) => {
              const badge = statusBadge(pres);
              const songCount = pres.songs?.length ?? 0;
              return (
                <li key={pres.id} className="coral-card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/apresentacoes/${pres.id}`}
                      className="min-w-0 flex-1 group"
                    >
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-[#1F6B4A] shrink-0" aria-hidden="true" />
                        <p className="font-bold text-base text-[#111827] group-hover:text-[#1F6B4A] truncate">
                          {pres.name}
                        </p>
                      </div>
                      <p className="text-xs text-[#4B5563] mt-1">
                        {t.presentations.songsCount.replace("{count}", String(songCount))}
                      </p>
                    </Link>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold shrink-0 ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E7E6]">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`${t.common.edit} ${pres.name}`}
                        onClick={() => openEditModal(pres)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#4B5563] hover:bg-[#EEF0EF]"
                      >
                        <Edit2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`${t.presentations.duplicate} ${pres.name}`}
                        onClick={() => void handleDuplicate(pres)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#4B5563] hover:bg-[#EEF0EF]"
                      >
                        <CopyPlus className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`${pres.status === "arquivada" ? t.presentations.restore : t.presentations.archive} ${pres.name}`}
                        onClick={() => void handleArchiveToggle(pres)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#4B5563] hover:bg-[#EEF0EF]"
                      >
                        {pres.status === "arquivada" ? (
                          <RotateCcw className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Archive className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>

                    <Link
                      href={`/apresentacoes/${pres.id}`}
                      className="min-h-[44px] inline-flex items-center gap-1 rounded-full bg-[#EAF4EE] px-4 py-2 text-xs font-bold text-[#1F6B4A] hover:bg-[#DCEEE3]"
                    >
                      <span>{t.common.open}</span>
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pres-modal-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E5E7E6] bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E5E7E6] px-5 py-4">
              <h2 id="pres-modal-title" className="text-lg font-bold text-[#111827]">
                {editing
                  ? t.presentations.editPresentation
                  : t.presentations.newPresentation}
              </h2>
              <button
                type="button"
                aria-label={t.common.close}
                onClick={() => setModalOpen(false)}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg hover:bg-[#EEF0EF]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-5 space-y-4">
              <div className="space-y-1">
                <label
                  htmlFor="pres-name-input"
                  className="text-xs font-bold text-[#4B5563]"
                >
                  {t.presentations.nameLabel}
                </label>
                <input
                  id="pres-name-input"
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder={t.presentations.namePlaceholder}
                  className="min-h-[44px] w-full rounded-xl border border-[#E5E7E6] bg-white px-3.5 py-2 text-sm text-[#111827]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="pres-drive-input"
                  className="text-xs font-bold text-[#4B5563]"
                >
                  {t.presentations.driveUrlLabel}
                </label>
                <input
                  id="pres-drive-input"
                  type="url"
                  value={formDriveUrl}
                  onChange={(e) => setFormDriveUrl(e.target.value)}
                  placeholder={t.presentations.driveUrlPlaceholder}
                  className="min-h-[44px] w-full rounded-xl border border-[#E5E7E6] bg-white px-3.5 py-2 text-sm text-[#111827]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="pres-status-select"
                  className="text-xs font-bold text-[#4B5563]"
                >
                  {t.manage.presentationStatus}
                </label>
                <select
                  id="pres-status-select"
                  value={formStatus}
                  onChange={(e) =>
                    setFormStatus(e.target.value as PresentationStatus)
                  }
                  className="min-h-[44px] w-full rounded-xl border border-[#E5E7E6] bg-white px-3.5 py-2 text-sm text-[#111827]"
                >
                  <option value="preparacao">{t.presentations.statusPrep}</option>
                  <option value="publicada">{t.presentations.statusPublished}</option>
                  <option value="realizada">{t.presentations.statusDone}</option>
                  <option value="arquivada">{t.presentations.statusArchived}</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="coral-pill-btn px-4 py-2 text-sm"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="coral-btn-primary px-5 py-2 text-sm"
                >
                  {t.common.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PresentationsPage() {
  return (
    <ConductorGate>
      <PresentationsContent />
    </ConductorGate>
  );
}
