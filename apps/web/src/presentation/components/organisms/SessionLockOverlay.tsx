import { WifiOff } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/use-i18n";

export interface SessionLockOverlayProps {
  open: boolean;
  /** Calls `POST /api/auth/logout`. It rejects when the call fails. */
  logout: () => Promise<void>;
  /** Runs after the logout succeeded. The app then opens `/entrar?expired=1`. */
  onLoggedOut: () => void;
  isOnline?: () => boolean;
}

/**
 * Blocks the screen after the web app stayed too long without a connection.
 * It follows the ConfirmDialog layer, but it does not close with Esc or a click outside:
 * the only way out is the logout, which runs when the network is back.
 */
export function SessionLockOverlay({
  open,
  logout,
  onLoggedOut,
  isOnline = () => navigator.onLine,
}: SessionLockOverlayProps) {
  const { t } = useI18n();
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);

  const attemptLogout = useCallback(async () => {
    if (closingRef.current || !isOnline()) return;
    closingRef.current = true;
    setClosing(true);
    try {
      await logout();
      onLoggedOut();
    } catch {
      // The server did not answer: keep the lock and try again on the next attempt.
    } finally {
      closingRef.current = false;
      setClosing(false);
    }
  }, [isOnline, logout, onLoggedOut]);

  useEffect(() => {
    if (!open) return;
    const onOnline = () => void attemptLogout();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [open, attemptLogout]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-lock-title"
      aria-describedby="session-lock-message"
      data-testid="session-lock-overlay"
    >
      <div className="coral-card w-full max-w-md p-6 space-y-5 shadow-xl bg-white">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-[#EAF4EE] text-[#1F6B4A]">
            <WifiOff className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1 min-w-0">
            <h2 id="session-lock-title" className="text-base font-bold text-[#111827] leading-snug">
              {t.sessionLock.title}
            </h2>
            <p id="session-lock-message" className="text-sm text-[#4B5563] leading-relaxed">
              {t.sessionLock.message}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#EEF0EF]">
          <button
            type="button"
            autoFocus
            disabled={closing}
            onClick={() => void attemptLogout()}
            data-testid="session-lock-retry"
            className="min-h-[44px] px-5 rounded-[10px] text-sm font-semibold text-white transition-colors bg-[#2F7D5B] hover:bg-[#256649] disabled:opacity-60"
          >
            {closing ? t.sessionLock.closing : t.sessionLock.retry}
          </button>
        </div>
      </div>
    </div>
  );
}
