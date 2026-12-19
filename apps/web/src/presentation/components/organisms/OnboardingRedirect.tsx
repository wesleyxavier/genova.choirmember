
import { apiFetch } from "@/infrastructure/http/api-fetch";
import { useEffect } from "react";
import { useRouter } from "@/presentation/hooks/use-router";
import { getChoristerProfile } from "@/presentation/lib/api-client";

/**
 * Renders nothing. Sends a device with no chorister profile and no conductor
 * session to the welcome screen. Offline or on error it does nothing.
 */
export function OnboardingRedirect({ role }: { role: string }) {
  const router = useRouter();

  useEffect(() => {
    const profile = getChoristerProfile();
    const hasProfile = Boolean(
      profile.onboarded || profile.voiceId || profile.unknownVoice
    );
    if (role === "conductor" || hasProfile) return;

    let active = true;
    apiFetch("/api/auth/session", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((session: { authenticated?: boolean; mode?: string } | null) => {
        if (active && session?.authenticated && session.mode === "chorister") {
          router.replace("/bem-vindo");
        }
      })
      .catch(() => {
        // Offline: stay on the home.
      });
    return () => {
      active = false;
    };
  }, [role, router]);

  return null;
}
