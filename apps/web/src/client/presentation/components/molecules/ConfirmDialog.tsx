"use client";

import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { useI18n } from "@/client/i18n/use-i18n";

export interface ConfirmDialogOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
}

interface PendingConfirmRequest {
  options: ConfirmDialogOptions;
  resolve: (confirmed: boolean) => void;
}

type ConfirmListener = (req: PendingConfirmRequest) => void;

const listeners = new Set<ConfirmListener>();

/**
 * Opens the in-app confirmation modal and resolves to true when confirmed or false when canceled.
 * Replaces native browser `window.confirm` dialogs everywhere in the app.
 */
export function openConfirmDialog(
  input: string | ConfirmDialogOptions
): Promise<boolean> {
  const options: ConfirmDialogOptions =
    typeof input === "string" ? { message: input } : input;
  const target = [...listeners][0];
  if (!target) {
    return Promise.resolve(false);
  }
  return new Promise<boolean>((resolve) => {
    target({ options, resolve });
  });
}

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  tone?: "default" | "danger";
  onConfirm: () => void;
  onCancel: () => void;
}

/** Accessible in-app confirmation dialog styled to match the Estilo B design tokens. */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  tone = "default",
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  const isDanger = tone === "danger";

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-message"
      data-testid="confirm-dialog"
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div className="coral-card w-full max-w-md p-6 space-y-5 shadow-xl bg-white">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
              isDanger
                ? "bg-[#FDECEA] text-[#9B2C2C]"
                : "bg-[#EAF4EE] text-[#1F6B4A]"
            }`}
          >
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1 min-w-0">
            <h2
              id="confirm-dialog-title"
              className="text-base font-bold text-[#111827] leading-snug"
            >
              {title}
            </h2>
            <p
              id="confirm-dialog-message"
              className="text-sm text-[#4B5563] leading-relaxed"
            >
              {message}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#EEF0EF]">
          <button
            type="button"
            onClick={onCancel}
            data-testid="confirm-dialog-cancel"
            className="min-h-[44px] px-4 rounded-[10px] border border-[#D1D5DB] bg-white text-sm font-semibold text-[#111827] hover:bg-[#F6F7F6]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            autoFocus
            onClick={onConfirm}
            data-testid="confirm-dialog-confirm"
            className={`min-h-[44px] px-5 rounded-[10px] text-sm font-semibold text-white transition-colors ${
              isDanger
                ? "bg-[#9B2C2C] hover:bg-[#7F2323]"
                : "bg-[#2F7D5B] hover:bg-[#256649]"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Global host mounted once in the root layout to serve imperative `openConfirmDialog` calls. */
export function ConfirmDialogHost() {
  const { t } = useI18n();
  const [queue, setQueue] = useState<PendingConfirmRequest[]>([]);

  useEffect(() => {
    const handler: ConfirmListener = (req) => {
      setQueue((prev) => [...prev, req]);
    };
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, []);

  const current = queue[0] ?? null;

  function settle(result: boolean) {
    setQueue((prev) => {
      const [head, ...rest] = prev;
      head?.resolve(result);
      return rest;
    });
  }

  return (
    <ConfirmDialog
      open={Boolean(current)}
      title={current?.options.title ?? t.common.confirmActionTitle}
      message={current?.options.message ?? ""}
      confirmLabel={current?.options.confirmLabel ?? t.common.confirm}
      cancelLabel={current?.options.cancelLabel ?? t.common.cancel}
      tone={current?.options.tone ?? "default"}
      onConfirm={() => settle(true)}
      onCancel={() => settle(false)}
    />
  );
}
