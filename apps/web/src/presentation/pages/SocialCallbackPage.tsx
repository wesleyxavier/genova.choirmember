import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { useLocation } from "react-router";
import {
  cleanupAppwriteSession,
  completeGoogleOAuth,
  consumeStoredNextPath,
} from "@/infrastructure/auth/appwrite-social-auth";
import {
  getSocialAuthConfig,
  loadRuntimeConfig,
  type SocialAuthConfig,
} from "@/infrastructure/config/runtime-config";
import { postSocialLogin } from "@/infrastructure/session/social-login.api";
import { LOGIN_CALLBACK_PATH, LOGIN_PATH } from "@/domain/services/route-access.service";
import { useI18n } from "@/i18n/use-i18n";
import { BrandLogo } from "@/presentation/components/atoms/menu/BrandLogo";
import { SocialAccessNotice } from "@/presentation/components/molecules/SocialAccessNotice";
import { setSessionAuthenticated } from "@/presentation/hooks/use-user-role";
import { useRouter } from "@/presentation/hooks/use-router";

interface CallbackErrorState {
  code: string;
  email?: string | null;
}

/** Handles the OAuth2 redirect from Appwrite, exchanges the JWT for `coral_session`, and redirects. */
export default function SocialCallbackPage() {
  const { t } = useI18n();
  const location = useLocation();
  const router = useRouter();
  const startedRef = useRef(false);
  const mountedRef = useRef(true);
  const [error, setError] = useState<CallbackErrorState | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const params = new URLSearchParams(location.search);
    const tokenId = params.get("tokenId") ?? params.get("userId");
    const secret = params.get("secret");

    if (typeof window !== "undefined") {
      window.history.replaceState({}, "", LOGIN_CALLBACK_PATH);
    }

    if (!tokenId || !secret) {
      setError({ code: "invalidCallbackParams" });
      return;
    }

    async function run(callbackTokenId: string, callbackSecret: string) {
      let socialConfig: SocialAuthConfig | null = null;
      try {
        const runtime = await loadRuntimeConfig();
        socialConfig = getSocialAuthConfig(runtime);
        if (!socialConfig.enabled || !socialConfig.endpoint || !socialConfig.projectId) {
          if (mountedRef.current) setError({ code: "providerUnavailable" });
          return;
        }

        const jwt = await completeGoogleOAuth(socialConfig, callbackTokenId, callbackSecret);
        const response = await postSocialLogin({ jwt });

        await cleanupAppwriteSession(socialConfig);

        const data = (await response.json().catch(() => ({}))) as {
          authenticated?: boolean;
          role?: "conductor" | "chorister";
          mode?: "conductor" | "chorister";
          code?: string;
          email?: string;
        };

        if (response.ok && data.authenticated) {
          setSessionAuthenticated(data.role ?? "chorister", data.mode ?? "chorister");
          if (mountedRef.current) {
            router.replace(consumeStoredNextPath());
          }
          return;
        }

        if (response.status === 403 && data.code === "MEMBER_NOT_ALLOWED") {
          if (mountedRef.current) {
            setError({ code: "MEMBER_NOT_ALLOWED", email: data.email ?? null });
          }
          return;
        }
        if (response.status === 403 && data.code === "EMAIL_NOT_VERIFIED") {
          if (mountedRef.current) setError({ code: "EMAIL_NOT_VERIFIED" });
          return;
        }
        if (response.status === 401) {
          if (mountedRef.current) setError({ code: "invalidSession" });
          return;
        }
        if (response.status === 502 || response.status === 503) {
          if (mountedRef.current) setError({ code: "providerUnavailable" });
          return;
        }
        if (mountedRef.current) setError({ code: "oauth" });
      } catch {
        if (socialConfig) {
          await cleanupAppwriteSession(socialConfig);
        }
        if (mountedRef.current) setError({ code: "providerUnavailable" });
      }
    }

    void run(tokenId, secret);
  }, [location.search, router]);

  return (
    <div className="min-h-screen bg-[#F6F7F6] flex flex-col">
      <header className="border-b border-[#E5E7E6] bg-white px-4 py-3 md:px-6">
        <div className="mx-auto flex h-10 max-w-[1248px] items-center">
          <BrandLogo className="block h-[30px] w-[133.33px] md:h-[38px] md:w-[168.89px]" />
          <span className="sr-only">{t.common.choirName}</span>
        </div>
      </header>

      <main
        data-testid="social-callback-screen"
        className="flex flex-1 items-center justify-center p-4"
      >
        <div className="w-full max-w-[440px] rounded-[16px] border border-[#E5E7E6] bg-white p-6 shadow-sm space-y-5 text-center">
          {!error ? (
            <div className="flex flex-col items-center gap-3 py-4">
              <Loader2
                className="h-8 w-8 animate-spin text-[#1F6B4A]"
                aria-hidden="true"
              />
              <h1 className="text-lg font-semibold text-[#111827]">
                {t.socialAuth.validatingTitle}
              </h1>
              <p className="text-sm text-[#5F6672]">{t.socialAuth.validatingSubtitle}</p>
            </div>
          ) : (
            <div className="space-y-4 text-left">
              <SocialAccessNotice code={error.code} email={error.email} />
              <button
                type="button"
                onClick={() => router.replace(LOGIN_PATH)}
                data-testid="social-back-to-login"
                className="min-h-[44px] w-full rounded-[10px] bg-[#2F7D5B] hover:bg-[#1F6B4A] px-5 py-2.5 text-sm font-semibold text-white transition-colors"
              >
                {t.socialAuth.backToLogin}
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
