"use client";

import { User } from "lucide-react";
import { useUserRole } from "@/application/hooks/use-user-role";
import type { UserRole } from "@/domain/constants/choir.constants";
import { useI18n } from "@/i18n/use-i18n";
import { LanguageSelector } from "../molecules/LanguageSelector";
import { type NavTab, TopNav } from "./TopNav";

export interface ScreenHeaderProps {
  active: NavTab;
  title: string;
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

  return (
    <header className="bg-[#1F5236] text-white border-b-4 border-[#E8913A]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          {badge && (
            <span className="inline-block bg-[#E07B2C] text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full mb-1">
              {badge}
            </span>
          )}
          {eyebrow && (
            <p className="text-xs text-white/80 font-semibold">{eyebrow}</p>
          )}
          <h1 className="font-serif-hero text-2xl md:text-3xl font-bold leading-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs md:text-sm text-white/80 mt-0.5">{subtitle}</p>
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
