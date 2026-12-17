"use client";

import Link from "next/link";
import React, { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { setConductorAuthenticated } from "@/application/hooks/use-user-role";
import { useI18n } from "@/i18n/use-i18n";

export interface ConductorGateProps {
  children: React.ReactNode;
}

export function ConductorGate({ children }: ConductorGateProps) {
  const { t } = useI18n();
  const [status, setStatus] = useState<"checking" | "authenticated" | "unauthenticated">(
    "checking"
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blockedSeconds, setBlockedSeconds] = useState(0);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/pin", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { authenticated: false }))
      .then((data: { authenticated?: boolean }) => {
        if (!active) return;
        if (data.authenticated) {
          setConductorAuthenticated();
          setStatus("authenticated");
        } else {
          setStatus("unauthenticated");
        }
      })
      .catch(() => {
        if (active) setStatus("unauthenticated");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (status === "unauthenticated") {
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [status]);

  useEffect(() => {
    if (blockedSeconds <= 0) return;
    const interval = window.setInterval(() => {
      setBlockedSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [blockedSeconds]);

  if (status === "checking") {
    return (
      <div
        aria-label={t.common.loading}
        className="min-h-screen bg-[#F6F7F6] flex items-center justify-center p-4"
      >
        <div className="w-full max-w-md h-64 rounded-2xl border border-[#E5E7E6] bg-white animate-pulse" />
      </div>
    );
  }

  if (status === "authenticated") {
    return <>{children}</>;
  }

  const isBlocked = blockedSeconds > 0;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || isBlocked) return;

    if (pin.length === 0) {
      setError(t.authPin.emptyError);
      inputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        authenticated?: boolean;
        remainingAttempts?: number;
        retryAfterSeconds?: number;
      };

      if (response.ok && data.authenticated) {
        setConductorAuthenticated();
        setStatus("authenticated");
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
          setError(t.authPin.invalidPinOneAttempt);
        } else if (typeof remaining === "number") {
          setError(
            t.authPin.invalidPinWithAttempts.replace("{count}", String(remaining))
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
    <main
      data-testid="conductor-pin-gate"
      className="min-h-screen bg-[#F6F7F6] flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E5E7E6] bg-white shadow-lg overflow-hidden">
        <div className="bg-[#1F6B4A] text-white px-6 py-5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold">{t.authPin.title}</h1>
            <p className="text-xs text-white/85">{t.common.choirName}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-sm text-[#4B5563]">{t.authPin.description}</p>

          <div className="space-y-1.5">
            <label
              htmlFor="gate-pin-input"
              className="block text-xs font-bold uppercase tracking-wide text-[#4B5563]"
            >
              {t.authPin.pinLabel}
            </label>
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                id="gate-pin-input"
                type={showPin ? "text" : "password"}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder={t.authPin.pinPlaceholder}
                autoFocus
                autoComplete="current-password"
                disabled={submitting || isBlocked}
                data-testid="pin-input"
                className="min-h-[44px] flex-1 rounded-xl border border-[#E5E7E6] bg-white px-3.5 py-2 text-sm text-[#111827] placeholder:text-[#5F6672] focus:outline-none focus:ring-2 focus:ring-[#1F6B4A] disabled:opacity-60"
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
              className="rounded-xl border border-[#F59E0B]/40 bg-[#FEF3C7] px-3.5 py-2.5 text-sm font-medium text-[#92400E]"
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
              className="rounded-xl border border-[#B71C1C]/30 bg-[#FDECEA] px-3.5 py-2.5 text-sm font-medium text-[#B71C1C]"
            >
              {error}
            </p>
          )}

          <div className="flex flex-col gap-2.5 pt-1">
            <button
              type="submit"
              disabled={submitting || isBlocked}
              data-testid="pin-submit"
              className="min-h-[44px] w-full rounded-xl bg-[#1F6B4A] hover:bg-[#2F7D5B] px-5 py-2.5 text-sm font-bold text-white transition-colors disabled:opacity-50"
            >
              {submitting ? t.authPin.submitting : t.authPin.submit}
            </button>
            <Link
              href="/"
              data-testid="pin-cancel"
              className="min-h-[44px] w-full inline-flex items-center justify-center rounded-xl border border-[#E5E7E6] bg-white hover:bg-[#EEF0EF] px-4 py-2.5 text-sm font-bold text-[#111827] transition-colors"
            >
              {t.authPin.iamChorister}
            </Link>
          </div>
        </form>
      </div>
    </main>
  );
}
