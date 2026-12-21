import React, { useState } from "react";
import { UserPlus } from "lucide-react";
import type { MemberRole } from "@/infrastructure/members/members.api";
import { useI18n } from "@/i18n/use-i18n";

export interface MemberInviteFormProps {
  submitting?: boolean;
  error?: string | null;
  onSubmit: (input: { email: string; role: MemberRole }) => Promise<boolean>;
  onClearError?: () => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Form molecule to add a Google email and role to the choir allowlist. */
export function MemberInviteForm({
  submitting = false,
  error = null,
  onSubmit,
  onClearError,
}: MemberInviteFormProps) {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<MemberRole>("chorister");
  const [localError, setLocalError] = useState<string | null>(null);

  const visibleError = localError ?? error;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const trimmed = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(trimmed)) {
      setLocalError(t.members.invalidEmailError);
      return;
    }

    setLocalError(null);
    onClearError?.();
    const ok = await onSubmit({ email: trimmed, role });
    if (ok) {
      setEmail("");
      setRole("chorister");
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      data-testid="member-invite-form"
      className="rounded-[16px] border border-[#E5E7E6] bg-white p-5 space-y-4"
    >
      <h2 className="text-base font-semibold text-[#111827]">{t.members.inviteTitle}</h2>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
        <div className="sm:col-span-6 space-y-1.5">
          <label
            htmlFor="member-email-input"
            className="block text-xs font-semibold text-[#111827]"
          >
            {t.members.emailLabel}
          </label>
          <input
            id="member-email-input"
            type="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (localError) setLocalError(null);
              if (error) onClearError?.();
            }}
            placeholder={t.members.emailPlaceholder}
            disabled={submitting}
            autoComplete="off"
            data-testid="member-email-input"
            className={`min-h-[44px] w-full rounded-[10px] border bg-white px-3.5 py-2 text-sm text-[#111827] placeholder:text-[#5F6672] focus:outline-none focus:ring-2 focus:ring-[#2F7D5B] disabled:opacity-60 ${
              visibleError ? "border-[#9B2C2C]" : "border-[#D1D5DB]"
            }`}
          />
        </div>

        <div className="sm:col-span-3 space-y-1.5">
          <label
            htmlFor="member-role-select"
            className="block text-xs font-semibold text-[#111827]"
          >
            {t.members.roleLabel}
          </label>
          <select
            id="member-role-select"
            value={role}
            onChange={(event) => setRole(event.target.value as MemberRole)}
            disabled={submitting}
            data-testid="member-role-select"
            className="min-h-[44px] w-full rounded-[10px] border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#2F7D5B] disabled:opacity-60"
          >
            <option value="chorister">{t.common.chorister}</option>
            <option value="conductor">{t.common.conductor}</option>
          </select>
        </div>

        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={submitting}
            data-testid="member-add-submit"
            className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-[10px] bg-[#2F7D5B] hover:bg-[#1F6B4A] px-4 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{submitting ? t.members.adding : t.members.addAction}</span>
          </button>
        </div>
      </div>

      {visibleError && (
        <p
          role="alert"
          data-testid="member-invite-error"
          className="text-xs font-semibold text-[#9B2C2C]"
        >
          {visibleError}
        </p>
      )}
    </form>
  );
}
