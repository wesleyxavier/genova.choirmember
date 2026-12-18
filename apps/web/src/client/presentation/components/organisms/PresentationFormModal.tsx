"use client";

import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { setHasUnsavedChanges } from "@/client/application/hooks/use-user-role";
import type { PresentationStatus } from "@/shared/domain/constants/choir.constants";
import type { Presentation } from "@/shared/domain/entities/choir";
import { useI18n } from "@/client/i18n/use-i18n";
import {
  UnauthorizedSessionError,
  savePresentationApi,
} from "@/client/presentation/lib/api-client";
import { localToday } from "@/client/presentation/lib/home-format";

export interface PresentationFormModalProps {
  /** Presentation being edited; null creates a new one. */
  editing: Presentation | null;
  /** Order given to a new presentation. */
  nextOrder: number;
  onClose: () => void;
  onSaved: (presentation: Presentation) => void;
  onError: (message: string) => void;
}

const FIELD_CLASS =
  "min-h-[44px] w-full rounded-xl border border-[#E5E7E6] bg-white px-3.5 py-2 text-sm text-[#111827]";
const LABEL_CLASS = "text-xs font-bold text-[#4B5563]";

function initialDatesFor(editing: Presentation | null): string[] {
  if (editing?.dates && editing.dates.length > 0) {
    return [...editing.dates].sort();
  }
  if (editing?.date) return [editing.date];
  return [localToday()];
}

/** Create/edit window of a presentation. Mount it to open it. */
export function PresentationFormModal({
  editing,
  nextOrder,
  onClose,
  onSaved,
  onError,
}: PresentationFormModalProps) {
  const { t } = useI18n();
  const today = localToday();
  const [name, setName] = useState(editing?.name ?? "");
  const [dates, setDates] = useState<string[]>(() => initialDatesFor(editing));
  const [pendingDate, setPendingDate] = useState("");
  const [activeFrom, setActiveFrom] = useState(editing?.activeFrom ?? "");
  const [activeUntil, setActiveUntil] = useState(editing?.activeUntil ?? "");
  const [driveUrl, setDriveUrl] = useState(editing?.driveUrl ?? "");
  const [status, setStatus] = useState<PresentationStatus>(
    editing?.status ?? "preparacao"
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const dirty =
    name !== (editing?.name ?? "") ||
    driveUrl !== (editing?.driveUrl ?? "") ||
    activeFrom !== (editing?.activeFrom ?? "") ||
    activeUntil !== (editing?.activeUntil ?? "") ||
    status !== (editing?.status ?? "preparacao") ||
    JSON.stringify(dates) !== JSON.stringify(initialDatesFor(editing));

  useEffect(() => setHasUnsavedChanges(dirty), [dirty]);

  function addDate(candidate: string) {
    if (!candidate) return;
    setValidationError(null);
    setDates((prev) =>
      prev.includes(candidate) ? prev : [...prev, candidate].sort()
    );
    setPendingDate("");
  }

  function removeDate(target: string) {
    setDates((prev) => prev.filter((d) => d !== target));
  }

  const hasPastDate = dates.some((d) => d < today);
  const hasPastPeriod = Boolean(activeUntil && activeUntil < today);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;

    const finalDates =
      pendingDate && !dates.includes(pendingDate)
        ? [...dates, pendingDate].sort()
        : dates;

    if (finalDates.length === 0) {
      setValidationError(t.presentations.atLeastOneDateError);
      return;
    }

    if (activeFrom && activeUntil && activeUntil < activeFrom) {
      setValidationError(t.presentations.invalidPeriodError);
      return;
    }

    setValidationError(null);
    setSaving(true);
    try {
      const saved = await savePresentationApi({
        id: editing?.id,
        name: name.trim(),
        driveUrl: driveUrl.trim() || null,
        status,
        published: status === "publicada" || status === "current",
        order: editing?.order ?? nextOrder,
        songs: editing?.songs ?? [],
        dates: finalDates,
        date: finalDates[0] ?? null,
        time: null,
        activeFrom: activeFrom || null,
        activeUntil: activeUntil || null,
      });
      onSaved(saved);
    } catch (err) {
      onError(
        err instanceof UnauthorizedSessionError
          ? t.authPin.sessionExpiredWarning
          : t.manage.feedbackError
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pres-modal-title"
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E5E7E6] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E5E7E6] px-5 py-4">
          <h2 id="pres-modal-title" className="text-lg font-bold text-[#111827]">
            {editing ? t.presentations.editPresentation : t.presentations.newPresentation}
          </h2>
          <button
            type="button"
            aria-label={t.common.close}
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg hover:bg-[#EEF0EF]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-1">
            <label htmlFor="pres-name-input" className={LABEL_CLASS}>
              {t.presentations.nameLabel}
            </label>
            <input
              id="pres-name-input"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.presentations.namePlaceholder}
              className={FIELD_CLASS}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="pres-date-input" className={LABEL_CLASS}>
              {t.presentations.datesLabel}
            </label>
            {dates.length > 0 && (
              <div className="flex flex-wrap gap-1.5" data-testid="pres-dates-chips">
                {dates.map((d) => (
                  <span
                    key={d}
                    className="inline-flex items-center gap-1 rounded-full border border-[#E5E7E6] bg-[#F6F7F6] px-3 py-1 text-xs font-semibold text-[#111827]"
                  >
                    <span>{d.split("-").reverse().join("/")}</span>
                    <button
                      type="button"
                      data-testid={`remove-date-${d}`}
                      aria-label={`${t.common.delete} ${d}`}
                      onClick={() => removeDate(d)}
                      className="rounded-full p-0.5 text-[#5F6672] hover:bg-[#EEF0EF] hover:text-[#9B2C2C]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <input
                id="pres-date-input"
                type="date"
                value={pendingDate}
                onChange={(e) => setPendingDate(e.target.value)}
                className={FIELD_CLASS}
              />
              <button
                type="button"
                data-testid="add-presentation-date"
                onClick={() => addDate(pendingDate)}
                disabled={!pendingDate}
                className="coral-pill-btn shrink-0 px-3.5 text-xs inline-flex items-center gap-1 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.presentations.addDate}</span>
              </button>
            </div>
            {hasPastDate && (
              <p className="text-xs text-[#4B5563]">{t.presentations.pastDateWarning}</p>
            )}
          </div>

          <div className="space-y-2">
            <p className={LABEL_CLASS}>{t.presentations.activePeriodTitle}</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1 min-w-0">
                <label htmlFor="pres-active-from" className="text-[11px] font-semibold text-[#5F6672]">
                  {t.presentations.activeFromLabel}
                </label>
                <input
                  id="pres-active-from"
                  type="date"
                  value={activeFrom}
                  onChange={(e) => {
                    setValidationError(null);
                    setActiveFrom(e.target.value);
                  }}
                  className={FIELD_CLASS}
                />
              </div>
              <div className="space-y-1 min-w-0">
                <label htmlFor="pres-active-until" className="text-[11px] font-semibold text-[#5F6672]">
                  {t.presentations.activeUntilLabel}
                </label>
                <input
                  id="pres-active-until"
                  type="date"
                  value={activeUntil}
                  onChange={(e) => {
                    setValidationError(null);
                    setActiveUntil(e.target.value);
                  }}
                  className={FIELD_CLASS}
                />
              </div>
            </div>
            {hasPastPeriod && (
              <p className="text-xs text-[#4B5563]">{t.presentations.pastPeriodWarning}</p>
            )}
          </div>

          <div className="space-y-1">
            <label htmlFor="pres-drive-input" className={LABEL_CLASS}>
              {t.presentations.driveUrlLabel}
            </label>
            <input
              id="pres-drive-input"
              type="url"
              value={driveUrl}
              onChange={(e) => setDriveUrl(e.target.value)}
              placeholder={t.presentations.driveUrlPlaceholder}
              className={FIELD_CLASS}
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="pres-status-select" className={LABEL_CLASS}>
              {t.manage.presentationStatus}
            </label>
            <select
              id="pres-status-select"
              value={status}
              onChange={(e) => setStatus(e.target.value as PresentationStatus)}
              className={FIELD_CLASS}
            >
              <option value="preparacao">{t.presentations.statusPrep}</option>
              <option value="publicada">{t.presentations.statusPublished}</option>
              <option value="realizada">{t.presentations.statusDone}</option>
              <option value="arquivada">{t.presentations.statusArchived}</option>
            </select>
          </div>

          {validationError && (
            <p
              role="alert"
              data-testid="pres-form-error"
              className="rounded-xl bg-[#FDF2F2] px-3.5 py-2.5 text-xs font-semibold text-[#9B2C2C]"
            >
              {validationError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="coral-pill-btn px-4 py-2 text-sm">
              {t.common.cancel}
            </button>
            <button type="submit" disabled={saving} className="coral-btn-primary px-5 py-2 text-sm">
              {t.common.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
