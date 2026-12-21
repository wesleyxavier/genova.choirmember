import { RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/use-i18n";
import { screenUpdatedStore } from "@/infrastructure/cache/screen-updated.store";

/** How long the alert stays on the screen. */
export const UPDATED_ALERT_MS = 3000;

/**
 * Toast in the bottom-right corner (bottom edge on mobile) that says the screen was updated.
 * It is not modal and never takes focus. It only reacts to events that happen after it mounted.
 */
export function UpdatedAlert() {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const unsubscribe = screenUpdatedStore.subscribe(() => {
      setVisible(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setVisible(false), UPDATED_ALERT_MS);
    });
    return () => {
      unsubscribe();
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  if (!visible) return null;

  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex justify-center sm:inset-x-auto sm:right-4 sm:justify-end">
      <div
        role="status"
        data-testid="updated-alert"
        className="updated-alert flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 shadow-lg"
      >
        <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{t.states.screenUpdated}</span>
      </div>
    </div>
  );
}
