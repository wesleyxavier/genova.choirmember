"use client";

interface FeedbackBannerProps {
  type: "success" | "error";
  message: string;
  onDismiss?: () => void;
}

export function FeedbackBanner({ type, message, onDismiss }: FeedbackBannerProps) {
  const styles =
    type === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : "border-rose-200 bg-rose-50 text-rose-800";

  return (
    <div
      role="status"
      className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium ${styles}`}
    >
      <span>{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="ml-4 text-xs underline opacity-75 hover:opacity-100"
        >
          ×
        </button>
      )}
    </div>
  );
}
