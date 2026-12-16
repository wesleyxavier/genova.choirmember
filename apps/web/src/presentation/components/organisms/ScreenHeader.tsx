"use client";

import { User } from "lucide-react";
import { useUserRole } from "@/application/hooks/use-user-role";
import type { UserRole } from "@/domain/constants/choir.constants";
import { useI18n } from "@/i18n/use-i18n";
import { LanguageSelector } from "../molecules/LanguageSelector";
import { type NavTab, TopNav } from "./TopNav";

export interface ScreenHeaderProps {
  active: NavTab;
  title?: string;
  eyebrow?: string;
  subtitle?: string;
  badge?: string;
  role?: UserRole;
  onToggleRole?: () => void;
}

export function ScreenHeader({
  active,
  title,
  eyebrow,
  subtitle,
  badge,
  role,
  onToggleRole,
}: ScreenHeaderProps) {
  const [hookRole, hookToggleRole] = useUserRole();
  const { t } = useI18n();

  const currentRole = role ?? hookRole;
  const handleToggleRole = onToggleRole ?? hookToggleRole;
  const fixedBadge =
    badge ?? (currentRole === "conductor" ? t.home.conductorPanel : undefined);
  const fixedEyebrow =
    eyebrow ??
    (currentRole === "conductor"
      ? t.home.conductorGreeting
      : t.home.choristerGreeting);
  const fixedChoirName =
    active === "home" && title ? title : t.common.choirName;
  const fixedSubtitle =
    subtitle ?? (currentRole === "chorister" ? t.home.choristerSubtitle : undefined);

  return (
    <header className="bg-[#1F5236] text-white border-b-4 border-[#E8913A]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          {fixedBadge && (
            <span className="inline-block bg-[#E07B2C] text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full mb-1">
              {fixedBadge}
            </span>
          )}
          {fixedEyebrow && (
            <p className="text-xs text-white/80 font-semibold">{fixedEyebrow}</p>
          )}
          {active === "home" ? (
            <h1 className="font-serif-hero text-2xl md:text-3xl font-bold leading-tight">
              {fixedChoirName}
            </h1>
          ) : (
            <p className="font-serif-hero text-2xl md:text-3xl font-bold leading-tight">
              {fixedChoirName}
            </p>
          )}
          {fixedSubtitle && (
            <p className="text-xs md:text-sm text-white/80 mt-0.5">{fixedSubtitle}</p>
          )}
        </div>

        <TopNav active={active} role={currentRole} />

        <div className="flex items-center gap-2.5 shrink-0">
          <LanguageSelector />
          <button
            type="button"
            onClick={handleToggleRole}
            title={t.common.switchRole}
            data-testid="role-toggle"
            className="rounded-full bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-bold text-white transition-colors whitespace-nowrap"
          >
            {currentRole === "conductor"
              ? t.common.choristerMode
              : t.common.conductorMode}
          </button>
          <div
            aria-hidden="true"
            className="w-10 h-10 rounded-full bg-white text-[#1F5236] flex items-center justify-center shrink-0"
          >
            <User className="w-5 h-5" />
          </div>
        </div>
      </div>
    </header>
  );
}
