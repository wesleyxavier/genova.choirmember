"use client";

import { AlertCircle, FolderOpen, RefreshCw, SearchX } from "lucide-react";
import { useI18n } from "@/client/i18n/use-i18n";

export function ListSkeleton({ count = 4 }: { count?: number }) {
  const { t } = useI18n();
  return (
    <div
      aria-label={t.common.loading}
      data-testid="list-skeleton"
      className="grid grid-cols-1 md:grid-cols-2 gap-3"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="h-24 rounded-2xl border border-[#E5E7E6] bg-[#EEF0EF] animate-pulse"
        />
      ))}
    </div>
  );
}

export function ListErrorState({
  message,
  onRetry,
}: {
  message?: string;
  onRetry: () => void;
}) {
  const { t } = useI18n();
  return (
    <div
      role="alert"
      data-testid="list-error-state"
      className="coral-card p-6 sm:p-8 text-center space-y-3"
    >
      <div className="w-11 h-11 rounded-full bg-[#FDECEA] text-[#B71C1C] flex items-center justify-center mx-auto">
        <AlertCircle className="w-5 h-5" aria-hidden="true" />
      </div>
      <div className="space-y-1">
        <h2 className="text-base font-bold text-[#111827]">{t.states.errorTitle}</h2>
        <p className="text-sm text-[#4B5563]">
          {message || t.states.errorDescription}
        </p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="coral-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm"
      >
        <RefreshCw className="w-4 h-4" aria-hidden="true" />
        <span>{t.states.retry}</span>
      </button>
    </div>
  );
}

export function SearchEmptyState({ onClear }: { onClear: () => void }) {
  const { t } = useI18n();
  return (
    <div
      data-testid="search-empty-state"
      className="coral-card p-6 sm:p-8 text-center space-y-3"
    >
      <div className="w-11 h-11 rounded-full bg-[#EAF4EE] text-[#1F6B4A] flex items-center justify-center mx-auto">
        <SearchX className="w-5 h-5" aria-hidden="true" />
      </div>
      <div className="space-y-1">
        <h2 className="text-base font-bold text-[#111827]">
          {t.states.searchEmptyTitle}
        </h2>
        <p className="text-sm text-[#4B5563]">{t.states.searchEmptyDescription}</p>
      </div>
      <button
        type="button"
        onClick={onClear}
        className="coral-pill-btn inline-flex items-center px-5 py-2.5 text-sm"
      >
        {t.states.clearSearch}
      </button>
    </div>
  );
}

export function CollectionEmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div
      data-testid="collection-empty-state"
      className="coral-card p-6 sm:p-8 text-center space-y-3"
    >
      <div className="w-11 h-11 rounded-full bg-[#EAF4EE] text-[#1F6B4A] flex items-center justify-center mx-auto">
        <FolderOpen className="w-5 h-5" aria-hidden="true" />
      </div>
      <div className="space-y-1">
        <h2 className="text-base font-bold text-[#111827]">{title}</h2>
        <p className="text-sm text-[#4B5563]">{description}</p>
      </div>
      {action && <div className="pt-1 flex justify-center">{action}</div>}
    </div>
  );
}
