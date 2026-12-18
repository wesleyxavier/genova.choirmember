"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuthSession } from "@/client/application/hooks/use-user-role";
import { useHomeData } from "@/client/presentation/hooks/use-home-data";
import { useI18n } from "@/client/i18n/use-i18n";
import { ListErrorState } from "../molecules/ListStateView";
import { HomeChoristerView } from "./HomeChoristerView";
import { HomeConductorView } from "./HomeConductorView";
import { OnboardingRedirect } from "./OnboardingRedirect";
import { AppHeader } from "./AppHeader";

function HomeSkeleton() {
  const { t } = useI18n();
  return (
    <main
      aria-label={t.common.loading}
      data-testid="home-skeleton"
      className="mx-auto flex max-w-[1248px] flex-col gap-6 px-4 pt-6 md:px-6 md:pt-8"
    >
      <div className="h-14 max-w-sm animate-pulse rounded-[16px] bg-[#EEF0EF]" />
      <div className="h-64 animate-pulse rounded-[16px] bg-[#EEF0EF]" />
    </main>
  );
}

export function HomeScreen() {
  const router = useRouter();
  const { mode: role, toggleRole, verified, authenticated } = useAuthSession();
  const isOffline = typeof navigator !== "undefined" && !navigator.onLine;
  const canLoad = verified && (authenticated || isOffline);
  const { state, reload } = useHomeData(role, canLoad);

  useEffect(() => {
    if (verified && !authenticated && navigator.onLine) {
      router.replace("/entrar");
    }
  }, [verified, authenticated, router]);

  return (
    <div className="min-h-screen bg-[#F6F7F6]">
      <OnboardingRedirect role={role} />
      <AppHeader active="home" role={role} onToggleRole={toggleRole} />
      {state.status === "loading" && <HomeSkeleton />}
      {state.status === "error" && (
        <main className="mx-auto max-w-[560px] px-4 py-8">
          <ListErrorState onRetry={reload} />
        </main>
      )}
      {state.status === "ready" &&
        (role === "conductor" ? (
          <HomeConductorView data={state.data} onChanged={reload} />
        ) : (
          <HomeChoristerView data={state.data} />
        ))}
    </div>
  );
}
