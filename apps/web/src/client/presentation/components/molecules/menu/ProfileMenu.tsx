"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { ChevronDown, LogOut, Music, Settings, Trash2, Upload } from "lucide-react";
import { useAuthSession } from "@/client/application/hooks/use-user-role";
import type { UserRole } from "@/shared/domain/constants/choir.constants";
import { useI18n } from "@/client/i18n/use-i18n";
import {
  type ChoristerProfile,
  fetchChoir,
  getChoristerProfile,
} from "@/client/presentation/lib/api-client";
import { initialsOf } from "@/client/presentation/lib/home-format";
import { InitialsAvatar } from "../../atoms/menu/InitialsAvatar";
import { MenuLanguageSwitch } from "./MenuLanguageSwitch";
import { MenuModeSwitch } from "./MenuModeSwitch";

interface ProfileMenuProps {
  role: UserRole;
  onToggleRole?: () => void;
}

const itemClass =
  "flex min-h-[44px] w-full items-center gap-2.5 rounded-[10px] px-3 text-left text-sm font-semibold transition-colors";

function Divider() {
  return <div role="separator" className="my-1 h-px bg-[#EEF0EF]" />;
}

function useStoredProfile(): ChoristerProfile {
  const [profile, setProfile] = useState<ChoristerProfile>({});
  useEffect(() => {
    const read = () => setProfile(getChoristerProfile());
    read();
    window.addEventListener("choirmember-profile-change", read);
    return () => window.removeEventListener("choirmember-profile-change", read);
  }, []);
  return profile;
}

function useChoirNames(role: UserRole) {
  const [names, setNames] = useState<{ choir: string | null; conductor: string | null }>({
    choir: null,
    conductor: null,
  });
  useEffect(() => {
    let alive = true;
    fetchChoir()
      .then(({ choir }) => {
        if (alive) setNames({ choir: choir.name ?? null, conductor: choir.regenteName ?? null });
      })
      .catch(() => {
        // Without the choir data the menu keeps the generic initials and labels.
      });
    return () => {
      alive = false;
    };
  }, [role]);
  return names;
}

export function ProfileMenu({ role, onToggleRole }: ProfileMenuProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const profile = useStoredProfile();
  const names = useChoirNames(role);
  const auth = useAuthSession(t.navV3.unsavedConfirm);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const effectiveRole = auth.authenticated ? auth.mode : role;
  const isConductor = effectiveRole === "conductor";
  const canSwitchMode = auth.accountRole === "conductor";
  const personName =
    isConductor || canSwitchMode ? (names.conductor ?? profile.name ?? null) : (profile.name ?? null);
  const roleLabel = isConductor ? t.common.conductorMode : t.common.choristerMode;
  const initials = initialsOf(personName) ?? (isConductor ? "RG" : "CR");

  const close = () => setOpen(false);
  const selectMode = (next: UserRole) => {
    close();
    if (next === effectiveRole) return;
    if (auth.authenticated) {
      void auth.switchMode(next);
    } else {
      onToggleRole?.();
    }
  };
  const handleLogout = () => {
    close();
    void auth.logout();
  };
  const link = (href: string, icon: ReactNode, label: string) => (
    <Link
      href={href}
      role="menuitem"
      onClick={close}
      className={`${itemClass} text-[#111827] hover:bg-[#F6F7F6]`}
    >
      {icon}
      <span>{label}</span>
    </Link>
  );
  const iconClass = "h-[18px] w-[18px] shrink-0";

  return (
    <div ref={rootRef} className="relative ml-auto flex shrink-0 items-center">
      <button
        type="button"
        aria-label={t.navV3.menuLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        data-testid="avatar-menu-button"
        onClick={() => setOpen((value) => !value)}
        className="flex h-11 min-w-11 items-center justify-center gap-2.5 rounded-full bg-white text-[#111827] transition-colors hover:bg-[#F6F7F6] md:border md:border-[#E5E7E6] md:p-1 lg:pr-3"
      >
        <InitialsAvatar initials={initials} />
        <span className="hidden text-[13px] font-semibold leading-4 lg:inline">
          {isConductor ? t.common.conductorMode : t.common.chorister}
        </span>
        <ChevronDown className="hidden h-3.5 w-3.5 lg:block" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          data-testid="avatar-menu-dropdown"
          className="absolute right-0 top-[49px] z-50 max-h-[calc(100dvh-80px)] w-[338px] max-w-[calc(100vw-32px)] overflow-y-auto rounded-2xl border border-[#E5E7E6] bg-white p-2 text-[#111827] shadow-[0_18px_44px_rgba(0,0,0,0.18)] md:top-[60px] lg:right-6"
        >
          <div className="px-3 pb-2.5 pt-3">
            <p className="truncate text-[15px] font-bold leading-[19px]">
              {personName || (isConductor ? t.navV3.conductorOption : t.common.chorister)}
            </p>
            <p className="text-xs leading-[15px] text-[#5F6672]">
              {roleLabel} · {names.choir || t.common.choirName}
            </p>
            {!isConductor && (
              <p className="mt-1 text-xs leading-[15px] text-[#5F6672]">
                {t.navV3.yourVoice}:{" "}
                <span className="font-semibold text-[#111827]">
                  {profile.voiceName || t.navV3.noVoiceSelected}
                </span>
              </p>
            )}
          </div>

          {canSwitchMode && (
            <>
              <Divider />
              <MenuModeSwitch role={effectiveRole} onSelect={selectMode} />
            </>
          )}
          <Divider />
          <MenuLanguageSwitch />
          <Divider />

          {isConductor ? (
            <>
              {link("/importar", <Upload className={iconClass} aria-hidden="true" />, t.navV3.import)}
              {link("/configuracoes", <Settings className={iconClass} aria-hidden="true" />, t.navV3.settings)}
              {link("/lixeira", <Trash2 className={iconClass} aria-hidden="true" />, t.navV3.trash)}
            </>
          ) : (
            link("/bem-vindo", <Music className={iconClass} aria-hidden="true" />, t.navV3.changeVoice)
          )}
          <Divider />
          <button
            type="button"
            role="menuitem"
            data-testid="logout-button"
            onClick={handleLogout}
            className={`${itemClass} text-[#9B2C2C] hover:bg-[#FDF2F2]`}
          >
            <LogOut className={iconClass} aria-hidden="true" />
            <span>{t.authPin.signOut}</span>
          </button>
        </div>
      )}
    </div>
  );
}
