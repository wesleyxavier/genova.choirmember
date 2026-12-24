import { AlertCircle } from "lucide-react";
import { useI18n } from "@/i18n/use-i18n";

export type SocialErrorCode =
  | "MEMBER_NOT_ALLOWED"
  | "EMAIL_NOT_VERIFIED"
  | "oauth"
  | "providerUnavailable"
  | "invalidCallbackParams"
  | "invalidSession";

export interface SocialAccessNoticeProps {
  code: SocialErrorCode | string;
  email?: string | null;
}

/** Alert banner displaying Google login denial or provider errors. */
export function SocialAccessNotice({ code, email }: SocialAccessNoticeProps) {
  const { t } = useI18n();

  const message = (() => {
    switch (code) {
      case "MEMBER_NOT_ALLOWED":
        return email
          ? t.socialAuth.memberNotAllowed.replace("{email}", email)
          : t.socialAuth.memberNotAllowedGeneric;
      case "EMAIL_NOT_VERIFIED":
        return t.socialAuth.emailNotVerified;
      case "providerUnavailable":
        return t.socialAuth.providerUnavailable;
      case "invalidCallbackParams":
        return t.socialAuth.invalidCallbackParams;
      case "invalidSession":
        return t.socialAuth.invalidSessionError;
      case "oauth":
      default:
        return t.socialAuth.oauthError;
    }
  })();

  return (
    <div
      role="alert"
      data-testid="social-access-notice"
      className="flex items-start gap-2.5 rounded-[10px] border border-[#9B2C2C]/30 bg-[#FDECEA] px-3.5 py-2.5 text-sm font-medium text-[#9B2C2C]"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="break-words">{message}</span>
    </div>
  );
}
