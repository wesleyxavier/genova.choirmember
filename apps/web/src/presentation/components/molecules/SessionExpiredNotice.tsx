import { useI18n } from "@/i18n/use-i18n";

/** Strip shown on the login screen when the session ended (`/entrar?expired=1`). */
export function SessionExpiredNotice() {
  const { t } = useI18n();

  return (
    <p
      role="status"
      data-testid="session-expired-notice"
      className="rounded-[10px] border border-[#F59E0B]/40 bg-[#FEF3C7] px-3.5 py-2.5 text-sm font-medium text-[#92400E]"
    >
      {t.authPin.sessionExpiredWarning}
    </p>
  );
}
