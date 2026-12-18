"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Edit2, Megaphone, Plus, Trash2 } from "lucide-react";
import { setHasUnsavedChanges, useAuthSession } from "@/client/application/hooks/use-user-role";
import { MAX_NOTE_LENGTH } from "@/shared/domain/constants/choir.constants";
import type { Notice } from "@/shared/domain/entities/choir";
import { useI18n } from "@/client/i18n/use-i18n";
import {
  UnauthorizedSessionError,
  fetchNotices,
  saveNoticeApi,
} from "@/client/presentation/lib/api-client";
import { openConfirmDialog } from "@/client/presentation/components/molecules/ConfirmDialog";
import { FeedbackBanner } from "@/client/presentation/components/molecules/FeedbackBanner";
import {
  CollectionEmptyState,
  ListErrorState,
  ListSkeleton,
} from "@/client/presentation/components/molecules/ListStateView";
import { AppHeader } from "@/client/presentation/components/organisms/AppHeader";

export default function NoticesPage() {
  const { t } = useI18n();
  const router = useRouter();
  const { mode: role, toggleRole, verified, authenticated } = useAuthSession();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [activeFlag, setActiveFlag] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadNotices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchNotices();
      setNotices(res.notices);
    } catch {
      setError(t.states.errorDescription);
    } finally {
      setLoading(false);
    }
  }, [t.states.errorDescription]);

  useEffect(() => {
    if (!verified) return;
    if (!authenticated && navigator.onLine) {
      router.replace("/entrar?next=%2Frecados");
      return;
    }
    void loadNotices();
  }, [verified, authenticated, router, loadNotices, role]);

  useEffect(() => {
    return setHasUnsavedChanges(Boolean(text.trim() || editingId));
  }, [text, editingId]);

  function startEdit(notice: Notice) {
    setEditingId(notice.id);
    setText(notice.text);
    setActiveFlag(notice.active);
    setFeedback(null);
  }

  function resetForm() {
    setEditingId(null);
    setText("");
    setActiveFlag(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) {
      setFeedback({ type: "error", message: t.notices.emptyError });
      return;
    }
    if (trimmed.length > MAX_NOTE_LENGTH) {
      setFeedback({ type: "error", message: t.notices.maxLengthError });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      await saveNoticeApi({
        id: editingId ?? undefined,
        text: trimmed,
        active: activeFlag,
      });
      resetForm();
      await loadNotices();
      setFeedback({ type: "success", message: t.common.save });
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

  async function handleDeactivate(notice: Notice) {
    const confirmed = await openConfirmDialog({
      message: t.notices.confirmDelete,
      confirmLabel: t.common.delete,
      cancelLabel: t.common.cancel,
      tone: "danger",
    });
    if (!confirmed) return;
    try {
      await saveNoticeApi({
        id: notice.id,
        text: notice.text,
        active: false,
      });
      await loadNotices();
    } catch (err) {
      if (err instanceof UnauthorizedSessionError) {
        setFeedback({ type: "error", message: t.authPin.sessionExpiredWarning });
      } else {
        setFeedback({ type: "error", message: t.manage.feedbackError });
      }
    }
  }

  const visibleNotices =
    role === "conductor" ? notices : notices.filter((n) => n.active);
  const remaining = MAX_NOTE_LENGTH - text.length;

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-12">
      <AppHeader active="notices" role={role} onToggleRole={toggleRole} />

      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#111827]">{t.notices.title}</h1>
          <p className="text-sm text-[#4B5563] mt-1">{t.notices.subtitle}</p>
        </div>

        {feedback && (
          <FeedbackBanner
            type={feedback.type}
            message={feedback.message}
            onDismiss={() => setFeedback(null)}
          />
        )}

        {role === "conductor" && (
          <form
            onSubmit={handleSubmit}
            data-testid="notice-form"
            className="coral-card p-5 space-y-4"
          >
            <h2 className="text-base font-bold text-[#111827]">
              {editingId ? t.notices.editNotice : t.notices.newNotice}
            </h2>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="notice-text-input"
                  className="text-xs font-bold uppercase tracking-wide text-[#4B5563]"
                >
                  {t.notices.textLabel}
                </label>
                <span
                  data-testid="notice-char-counter"
                  className={`text-xs font-semibold ${
                    remaining < 20 ? "text-[#B71C1C]" : "text-[#4B5563]"
                  }`}
                >
                  {t.library.charsRemaining.replace("{count}", String(remaining))}
                </span>
              </div>
              <textarea
                id="notice-text-input"
                rows={3}
                maxLength={MAX_NOTE_LENGTH}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={t.notices.textPlaceholder}
                data-testid="notice-textarea"
                className="w-full rounded-xl border border-[#E5E7E6] bg-white px-3.5 py-2.5 text-sm text-[#111827] placeholder:text-[#5F6672] focus:outline-none focus:ring-2 focus:ring-[#1F6B4A]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-[#111827] cursor-pointer">
                <input
                  type="checkbox"
                  checked={activeFlag}
                  onChange={(e) => setActiveFlag(e.target.checked)}
                  className="w-4 h-4 accent-[#1F6B4A]"
                />
                <span>{t.notices.activeLabel}</span>
              </label>

              <div className="flex items-center gap-2">
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="coral-pill-btn px-4 py-2 text-sm"
                  >
                    {t.common.cancel}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving}
                  data-testid="notice-submit"
                  className="coral-btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-sm"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{t.common.save}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {loading && <ListSkeleton count={2} />}

        {!loading && error && (
          <ListErrorState message={error} onRetry={() => void loadNotices()} />
        )}

        {!loading && !error && visibleNotices.length === 0 && (
          <CollectionEmptyState
            title={t.notices.emptyTitle}
            description={t.notices.emptyDescription}
          />
        )}

        {!loading && !error && visibleNotices.length > 0 && (
          <ul className="space-y-3" data-testid="notices-list">
            {visibleNotices.map((notice) => (
              <li
                key={notice.id}
                className={`coral-card p-4 flex items-start justify-between gap-3 ${
                  !notice.active ? "opacity-60" : ""
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#EAF4EE] text-[#1F6B4A] flex items-center justify-center shrink-0">
                    <Megaphone className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p
                      data-testid="notice-item-text"
                      className="text-sm text-[#111827] whitespace-pre-wrap break-words"
                    >
                      {notice.text}
                    </p>
                    <p className="text-xs text-[#4B5563] mt-1">
                      {new Date(notice.updatedAt || notice.createdAt).toLocaleDateString()}
                      {!notice.active && " · Inativo"}
                    </p>
                  </div>
                </div>

                {role === "conductor" && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={t.common.edit}
                      onClick={() => startEdit(notice)}
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#1F6B4A] hover:bg-[#EAF4EE]"
                    >
                      <Edit2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    {notice.active && (
                      <button
                        type="button"
                        aria-label={t.common.delete}
                        onClick={() => void handleDeactivate(notice)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#B71C1C] hover:bg-[#FDECEA]"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
