
import React, { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Lock, X } from "lucide-react";
import {
  DISABLED_SOCIAL_AUTH_CONFIG,
  getRuntimeConfig,
  getSocialAuthConfig,
  loadRuntimeConfig,
  type SocialAuthConfig,
} from "@/infrastructure/config/runtime-config";
import { startGoogleOAuth } from "@/infrastructure/auth/appwrite-social-auth";
import { postLogin } from "@/infrastructure/session/login.api";
import { useI18n } from "@/i18n/use-i18n";
import { SocialAccessNotice } from "./SocialAccessNotice";
import { SocialLoginButton } from "./SocialLoginButton";

export interface PinModalProps {
  open: boolean;
  expiredWarning?: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function PinModal({
  open,
  expiredWarning = false,
  onClose,
  onSuccess,
}: PinModalProps) {
  const { t } = useI18n();
  const emailRef = useRef<HTMLInputElement>(null);

  const [socialAuth, setSocialAuth] = useState<SocialAuthConfig>(DISABLED_SOCIAL_AUTH_CONFIG);
  const [socialLoading, setSocialLoading] = useState(false);
  const [socialError, setSocialError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blockedSeconds, setBlockedSeconds] = useState(0);

  useEffect(() => {
    if (!open) return;
    setPin("");
    setShowPin(false);
    setError(null);
    setSocialError(null);
    setSocialLoading(false);
    const current = getRuntimeConfig();
    setSocialAuth(getSocialAuthConfig(current));
    let active = true;
    if (current.socialAuth === undefined) {
      void loadRuntimeConfig()
        .then((config) => {
          if (active) setSocialAuth(getSocialAuthConfig(config));
        })
        .catch(() => {
          if (active) setSocialAuth({ ...DISABLED_SOCIAL_AUTH_CONFIG });
        });
    }
    const timer = window.setTimeout(() => {
      emailRef.current?.focus();
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open]);

  useEffect(() => {
    if (blockedSeconds <= 0) return;
    const interval = window.setInterval(() => {
      setBlockedSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [blockedSeconds]);

  if (!open) return null;

  const isBlocked = blockedSeconds > 0;

  function handleGoogleReauth() {
    if (socialLoading || submitting) return;
    setSocialError(null);
    setSocialLoading(true);
    try {
      const nextPath =
        typeof window !== "undefined"
          ? `${window.location.pathname}${window.location.search}`
          : "/";
      startGoogleOAuth(socialAuth, nextPath);
    } catch {
      setSocialLoading(false);
      setSocialError("oauth");
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || isBlocked) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError(t.authPin.emptyEmailError);
      emailRef.current?.focus();
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError(t.authPin.invalidEmailError);
      emailRef.current?.focus();
      return;
    }
    if (pin.length === 0) {
      setError(t.authPin.emptyError);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await postLogin({ email: trimmedEmail, pin });

      const data = (await response.json().catch(() => ({}))) as {
        authenticated?: boolean;
        remainingAttempts?: number;
        retryAfterSeconds?: number;
      };

      if (response.ok && data.authenticated) {
        setPin("");
        setError(null);
        setBlockedSeconds(0);
        onSuccess();
        return;
      }

      if (response.status === 429) {
        const seconds =
          typeof data.retryAfterSeconds === "number" && data.retryAfterSeconds > 0
            ? data.retryAfterSeconds
            : 60;
        setBlockedSeconds(seconds);
        setError(null);
        return;
      }

      if (response.status === 401) {
        const remaining = data.remainingAttempts;
        if (remaining === 1) {
          setError(t.authPin.invalidCredentialsOneAttempt);
        } else if (typeof remaining === "number") {
          setError(
            t.authPin.invalidCredentialsWithAttempts.replace("{count}", String(remaining))
          );
        } else {
          setError(t.authPin.serverError);
        }
        return;
      }

      setError(t.authPin.serverError);
    } catch {
      setError(t.authPin.serverError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-modal-title"
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E5E7E6] bg-white text-[#111827] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E5E7E6] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#EAF4EE] text-[#1F6B4A] flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" aria-hidden="true" />
            </div>
            <h2
              id="pin-modal-title"
              className="text-lg font-bold text-[#111827]"
            >
              {t.authPin.loginTitle}
            </h2>
          </div>
          <button
            type="button"
            aria-label={t.common.close}
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-[#111827] hover:bg-[#EEF0EF]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-5 space-y-4">
          {expiredWarning && (
            <p
              role="status"
              data-testid="pin-expired-warning"
              className="rounded-xl border border-[#E5E7E6] bg-[#EEF0EF] px-3.5 py-2.5 text-xs font-semibold text-[#111827]"
            >
              {t.authPin.sessionExpiredWarning}
            </p>
          )}

          {socialError && <SocialAccessNotice code={socialError} />}

          {socialAuth.enabled && (
            <div className="space-y-3">
              <SocialLoginButton
                loading={socialLoading}
                disabled={submitting}
                onClick={handleGoogleReauth}
              />
              <div className="relative flex items-center" aria-hidden="true">
                <div className="w-full border-t border-[#E5E7E6]" />
                <span className="shrink-0 bg-white px-3 text-xs font-medium text-[#5F6672]">
                  {t.socialAuth.dividerOr}
                </span>
                <div className="w-full border-t border-[#E5E7E6]" />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="modal-email-input"
              className="block text-xs font-bold uppercase tracking-wide text-[#4B5563]"
            >
              {t.authPin.emailLabel}
            </label>
            <input
              ref={emailRef}
              id="modal-email-input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t.authPin.emailPlaceholder}
              autoFocus
              autoComplete="email"
              disabled={submitting || isBlocked}
              data-testid="login-email"
              className="min-h-[44px] w-full rounded-xl border border-[#E5E7E6] bg-white px-3.5 py-2 text-sm text-[#111827] placeholder:text-[#5F6672] focus:outline-none focus:ring-2 focus:ring-[#2F7D5B] disabled:opacity-60"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="regente-pin-input"
              className="block text-xs font-bold uppercase tracking-wide text-[#4B5563]"
            >
              {t.authPin.pinLabel}
            </label>
            <div className="flex items-center gap-2">
              <input
                id="regente-pin-input"
                type={showPin ? "text" : "password"}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder={t.authPin.pinPlaceholder}
                autoComplete="current-password"
                disabled={submitting || isBlocked}
                data-testid="pin-input"
                className="min-h-[44px] flex-1 rounded-xl border border-[#E5E7E6] bg-white px-3.5 py-2 text-sm text-[#111827] placeholder:text-[#5F6672] focus:outline-none focus:ring-2 focus:ring-[#2F7D5B] disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPin((prev) => !prev)}
                disabled={submitting || isBlocked}
                aria-label={showPin ? t.authPin.hidePin : t.authPin.showPin}
                data-testid="pin-toggle-visibility"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E5E7E6] bg-white px-3 text-xs font-bold text-[#111827] hover:bg-[#EEF0EF] disabled:opacity-60"
              >
                {showPin ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{showPin ? t.authPin.hidePin : t.authPin.showPin}</span>
              </button>
            </div>
          </div>

          {isBlocked && (
            <p
              role="alert"
              data-testid="pin-blocked-message"
              className="rounded-xl border border-[#9B2C2C]/30 bg-[#FDECEA] px-3.5 py-2.5 text-sm font-medium text-[#9B2C2C]"
            >
              {t.authPin.blockedMessage.replace(
                "{seconds}",
                String(blockedSeconds)
              )}
            </p>
          )}

          {!isBlocked && error && (
            <p
              role="alert"
              data-testid="pin-error-message"
              className="rounded-xl border border-[#9B2C2C]/30 bg-[#FDECEA] px-3.5 py-2.5 text-sm font-medium text-[#9B2C2C]"
            >
              {error}
            </p>
          )}

          <div className="flex flex-col sm:flex-row-reverse items-stretch sm:items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={submitting || isBlocked}
              data-testid="pin-submit"
              className="min-h-[44px] flex-1 sm:flex-initial rounded-xl bg-[#2F7D5B] hover:bg-[#1F6B4A] px-5 py-2.5 text-sm font-bold text-white transition-colors disabled:opacity-50"
            >
              {submitting ? t.authPin.submitting : t.authPin.submit}
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              data-testid="pin-cancel"
              className="min-h-[44px] flex-1 sm:flex-initial rounded-xl border border-[#E5E7E6] bg-white hover:bg-[#EEF0EF] px-4 py-2.5 text-sm font-bold text-[#111827] transition-colors disabled:opacity-50"
            >
              {t.common.cancel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
