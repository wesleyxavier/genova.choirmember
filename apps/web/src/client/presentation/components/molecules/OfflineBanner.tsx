"use client";

import { WifiOff } from "lucide-react";
import { useEffect, useState } from "react";
import { useI18n } from "@/client/i18n/use-i18n";

export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState<boolean>(true);

  useEffect(() => {
    if (typeof navigator !== "undefined") {
      setOnline(navigator.onLine);
    }
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return online;
}

export function OfflineBanner({ forceShow = false }: { forceShow?: boolean }) {
  const online = useOnlineStatus();
  const { t } = useI18n();

  if (online && !forceShow) return null;

  return (
    <div
      role="status"
      data-testid="offline-banner"
      className="bg-[#FEF3C7] text-[#92400E] border-b border-[#F59E0B]/40 px-4 py-2.5 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2"
    >
      <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>{t.states.offlineBanner}</span>
    </div>
  );
}
