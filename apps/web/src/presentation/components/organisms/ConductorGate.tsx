
import { apiFetch } from "@/infrastructure/http/api-fetch";
import { useRouter } from "@/presentation/hooks/use-router";
import React, { useEffect, useState } from "react";
import {
  clearClientSession,
  setSessionAuthenticated,
} from "@/presentation/hooks/use-user-role";
import { useI18n } from "@/i18n/use-i18n";

export interface ConductorGateProps {
  children: React.ReactNode;
}

export function ConductorGate({ children }: ConductorGateProps) {
  const { t } = useI18n();
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch("/api/auth/session", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { authenticated: false }))
      .then(
        (data: {
          authenticated?: boolean;
          role?: "conductor" | "chorister" | null;
          mode?: "conductor" | "chorister" | null;
        }) => {
          if (!active) return;
          if (!data.authenticated) {
            clearClientSession();
            const target =
              typeof window !== "undefined"
                ? `${window.location.pathname}${window.location.search}`
                : "/";
            router.replace(
              target && target !== "/"
                ? `/entrar?next=${encodeURIComponent(target)}`
                : "/entrar"
            );
            return;
          }

          const role = data.role ?? "conductor";
          const mode = data.mode ?? "conductor";
          setSessionAuthenticated(role, mode);

          if (role !== "conductor" || mode !== "conductor") {
            router.replace("/");
            return;
          }

          setAllowed(true);
        }
      )
      .catch(() => {
        if (active) router.replace("/entrar");
      });

    return () => {
      active = false;
    };
  }, [router]);

  if (!allowed) {
    return (
      <div
        aria-label={t.common.loading}
        className="min-h-screen bg-[#F6F7F6] flex items-center justify-center p-4"
      >
        <div className="w-full max-w-md h-64 rounded-2xl border border-[#E5E7E6] bg-white animate-pulse" />
      </div>
    );
  }

  return <>{children}</>;
}
