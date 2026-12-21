
import React, { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { useLocation } from "react-router";
import { SESSION_EXPIRED_QUERY_PARAM } from "@/domain/constants/session.constants";
import { resolveSafeNextPath } from "@/domain/services/route-access.service";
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
import { BrandLogo } from "@/presentation/components/atoms/menu/BrandLogo";
import { SessionExpiredNotice } from "@/presentation/components/molecules/SessionExpiredNotice";
import { SocialAccessNotice } from "@/presentation/components/molecules/SocialAccessNotice";
import { SocialLoginButton } from "@/presentation/components/molecules/SocialLoginButton";
import { setSessionAuthenticated } from "@/presentation/hooks/use-user-role";
import { useRouter } from "@/presentation/hooks/use-router";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage() {
  const { t } = useI18n();
  const router = useRouter();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const sessionExpired = searchParams.get(SESSION_EXPIRED_QUERY_PARAM) === "1";
  const socialError = searchParams.get("socialError");
  const socialErrorEmail = searchParams.get("email");
  const emailRef = useRef<HTMLInputElement>(null);
  const [socialAuth, setSocialAuth] = useState<SocialAuthConfig>(() => getSocialAuthConfig());
  const [socialLoading, setSocialLoading] = useState(false);
  const [localSocialError, setLocalSocialError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blockedSeconds, setBlockedSeconds] = useState(0);

  useEffect(() => {
    const current = getRuntimeConfig();
    if (current.socialAuth !== undefined) {
      setSocialAuth(getSocialAuthConfig(current));
      return;
    }
    let active = true;
    void loadRuntimeConfig()
      .then((config) => {
        if (active) setSocialAuth(getSocialAuthConfig(config));
      })
      .catch(() => {
        if (active) setSocialAuth({ ...DISABLED_SOCIAL_AUTH_CONFIG });
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      emailRef.current?.focus();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (blockedSeconds <= 0) return;
    const interval = window.setInterval(() => {
      setBlockedSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [blockedSeconds]);

  const isBlocked = blockedSeconds > 0;
  const visibleSocialError = localSocialError ?? socialError;

  function handleGoogleLogin() {
    if (socialLoading || submitting) return;
    setLocalSocialError(null);
    setSocialLoading(true);
    try {
      startGoogleOAuth(socialAuth, searchParams.get("next"));
    } catch {
      setSocialLoading(false);
      setLocalSocialError("oauth");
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
        role?: "conductor" | "chorister";
        mode?: "conductor" | "chorister";
        remainingAttempts?: number;
        retryAfterSeconds?: number;
      };

      if (response.ok && data.authenticated) {
        setSessionAuthenticated(data.role ?? "conductor", data.mode ?? "conductor");
        router.replace(resolveSafeNextPath(searchParams.get("next")));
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
    <div className="min-h-screen bg-[#F6F7F6] flex flex-col">
      <header className="border-b border-[#E5E7E6] bg-white px-4 py-3 md:px-6">
        <div className="mx-auto flex h-10 max-w-[1248px] items-center">
          <BrandLogo className="block h-[30px] w-[133.33px] md:h-[38px] md:w-[168.89px]" />
          <span className="sr-only">{t.common.choirName}</span>
        </div>
      </header>

      <main
        data-testid="login-screen"
        className="flex flex-1 items-center justify-center p-4"
      >
        <div className="w-full max-w-[440px] rounded-[16px] border border-[#E5E7E6] bg-white p-6 shadow-sm space-y-5">
          {sessionExpired && <SessionExpiredNotice />}
          {visibleSocialError && (
            <SocialAccessNotice code={visibleSocialError} email={socialErrorEmail} />
          )}
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EAF4EE] text-[#1F6B4A]">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-[22px] font-semibold leading-7 text-[#111827]">
                {t.authPin.loginTitle}
              </h1>
              <p className="text-xs text-[#5F6672]">{t.common.choirName}</p>
            </div>
          </div>

          {socialAuth.enabled && (
            <div className="space-y-4">
              <SocialLoginButton
                loading={socialLoading}
                disabled={submitting}
                onClick={handleGoogleLogin}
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

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="login-email-input"
                className="block text-xs font-semibold text-[#111827]"
              >
                {t.authPin.emailLabel}
              </label>
              <input
                ref={emailRef}
                id="login-email-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.authPin.emailPlaceholder}
                autoFocus
                autoComplete="email"
                disabled={submitting || isBlocked}
                data-testid="login-email"
                className={`min-h-[44px] w-full rounded-[10px] border bg-white px-3.5 py-2 text-sm text-[#111827] placeholder:text-[#5F6672] focus:outline-none focus:ring-2 focus:ring-[#2F7D5B] disabled:opacity-60 ${
                  error ? "border-[#9B2C2C]" : "border-[#D1D5DB]"
                }`}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="login-pin-input"
                className="block text-xs font-semibold text-[#111827]"
              >
                {t.authPin.pinLabel}
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="login-pin-input"
                  type={showPin ? "text" : "password"}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder={t.authPin.pinPlaceholder}
                  autoComplete="current-password"
                  disabled={submitting || isBlocked}
                  data-testid="pin-input"
                  className={`min-h-[44px] flex-1 rounded-[10px] border bg-white px-3.5 py-2 text-sm text-[#111827] placeholder:text-[#5F6672] focus:outline-none focus:ring-2 focus:ring-[#2F7D5B] disabled:opacity-60 ${
                    error ? "border-[#9B2C2C]" : "border-[#D1D5DB]"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPin((prev) => !prev)}
                  disabled={submitting || isBlocked}
                  aria-label={showPin ? t.authPin.hidePin : t.authPin.showPin}
                  data-testid="pin-toggle-visibility"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-[10px] border border-[#D1D5DB] bg-white px-3 text-xs font-semibold text-[#111827] hover:bg-[#EEF0EF] disabled:opacity-60"
                >
                  {showPin ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{showPin ? t.authPin.hidePin : t.authPin.showPin}</span>
                </button>
              </div>
            </div>

            {isBlocked && (
              <p
                role="alert"
                data-testid="pin-blocked-message"
                className="rounded-[10px] border border-[#9B2C2C]/30 bg-[#FDECEA] px-3.5 py-2.5 text-sm font-medium text-[#9B2C2C]"
              >
                {t.authPin.blockedMessage.replace("{seconds}", String(blockedSeconds))}
              </p>
            )}

            {!isBlocked && error && (
              <p
                role="alert"
                data-testid="pin-error-message"
                className="rounded-[10px] border border-[#9B2C2C]/30 bg-[#FDECEA] px-3.5 py-2.5 text-sm font-medium text-[#9B2C2C]"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || isBlocked}
              data-testid="pin-submit"
              className="min-h-[44px] w-full rounded-[10px] bg-[#2F7D5B] hover:bg-[#1F6B4A] px-5 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-50"
            >
              {submitting ? t.authPin.submitting : t.authPin.submit}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

