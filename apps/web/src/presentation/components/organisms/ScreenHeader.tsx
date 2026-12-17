"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  LogIn,
  LogOut,
  Music,
  Settings,
  Trash2,
  Upload,
} from "lucide-react";
import {
  OPEN_PIN_MODAL_EVENT,
  setConductorAuthenticated,
  useUserRole,
} from "@/application/hooks/use-user-role";
import type { UserRole } from "@/domain/constants/choir.constants";
import type { Locale } from "@/i18n/types";
import { useI18n } from "@/i18n/use-i18n";
import {
  type ChoristerProfile,
  getChoristerProfile,
} from "@/presentation/lib/api-client";
import { OfflineBanner } from "../molecules/OfflineBanner";
import { PinModal } from "../molecules/PinModal";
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

const LOCALE_OPTIONS: { locale: Locale; label: string }[] = [
  { locale: "pt-BR", label: "PT" },
  { locale: "en-US", label: "EN" },
  { locale: "es-ES", label: "ES" },
];

export function ScreenHeader({
  active,
  title,
  role,
  onToggleRole,
}: ScreenHeaderProps) {
  const [hookRole, hookToggleRole] = useUserRole();
  const { t, locale, setLocale } = useI18n();
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [expiredWarning, setExpiredWarning] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [profile, setProfile] = useState<ChoristerProfile>({});
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setProfile(getChoristerProfile());
    const onProfileChange = () => setProfile(getChoristerProfile());
    window.addEventListener("choirmember-profile-change", onProfileChange);
    return () =>
      window.removeEventListener("choirmember-profile-change", onProfileChange);
  }, []);

  useEffect(() => {
    const handleOpenPinModal = (event: Event) => {
      const detail = (event as CustomEvent<{ expired?: boolean }>).detail;
      setExpiredWarning(Boolean(detail?.expired));
      setPinModalOpen(true);
    };
    window.addEventListener(OPEN_PIN_MODAL_EVENT, handleOpenPinModal);
    return () =>
      window.removeEventListener(OPEN_PIN_MODAL_EVENT, handleOpenPinModal);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutsideClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [menuOpen]);

  const currentRole = role ?? hookRole;
  const handleToggleRole = onToggleRole ?? hookToggleRole;
  const brandTitle = title || t.common.choirName;

  const avatarInitials = (() => {
    if (currentRole === "conductor") return "RG";
    const name = profile.name?.trim();
    if (!name) return "CR";
    const parts = name.split(/\s+/);
    return parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : name.slice(0, 2).toUpperCase();
  })();

  const mobileTabClass = (isActive: boolean) =>
    `min-h-[44px] flex-1 inline-flex items-center justify-center px-2 py-2.5 text-sm border-b-[3px] transition-colors whitespace-nowrap ${
      isActive
        ? "border-[#2F7D5B] text-[#1F6B4A] font-semibold"
        : "border-transparent text-[#4B5563] font-medium hover:text-[#111827]"
    }`;

  return (
    <>
      <header className="sticky top-0 z-40 bg-white text-[#111827] border-b border-[#E5E7E6]">
        <div className="mx-auto max-w-[1200px] h-14 md:h-16 px-4 md:px-6 flex items-center justify-between md:justify-start gap-4 md:gap-8">
          <Link
            href="/"
            className="min-h-[44px] inline-flex items-center gap-2.5 min-w-0 text-[#111827]"
          >
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#2F7D5B"
              strokeWidth="1.8"
              strokeLinecap="round"
              aria-hidden="true"
              className="w-6 h-6 md:w-7 md:h-7 shrink-0"
            >
              <path d="M12 21c0-5 0-9 0-13" />
              <path d="M12 13c-3-1-5-4-5-8 3 0 5 3 5 6" />
              <path d="M12 13c3-1 5-4 5-8-3 0-5 3-5 6" />
            </svg>
            <span className="font-semibold text-[17px] md:text-[18px] truncate">
              {brandTitle}
            </span>
          </Link>

          <TopNav active={active} role={currentRole} />

          <div className="relative flex items-center shrink-0" ref={menuRef}>
            <button
              type="button"
              aria-label={t.navV3.menuLabel}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              data-testid="avatar-menu-button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="min-h-[44px] min-w-[44px] rounded-full border border-[#E5E7E6] bg-white text-[#111827] inline-flex items-center justify-center gap-2.5 p-1 md:pr-3 hover:bg-[#F6F7F6] transition-colors"
            >
              <span className="w-[34px] h-[34px] rounded-full bg-[#EAF4EE] text-[#1F6B4A] flex items-center justify-center font-bold text-sm shrink-0">
                {avatarInitials}
              </span>
              <span className="hidden md:inline text-[13px] font-semibold">
                {currentRole === "conductor"
                  ? t.common.conductorMode
                  : t.common.chorister}
              </span>
              <ChevronDown
                className="hidden md:block w-3.5 h-3.5 text-[#4B5563]"
                aria-hidden="true"
              />
            </button>

            {menuOpen && (
              <div
                role="menu"
                data-testid="avatar-menu-dropdown"
                className="absolute right-0 top-14 w-64 rounded-2xl border border-[#E5E7E6] bg-white text-[#111827] shadow-xl p-2 space-y-1 z-50"
              >
                <div className="px-3 py-2 border-b border-[#E5E7E6]">
                  <p className="text-xs font-bold text-[#1F6B4A] uppercase tracking-wide">
                    {currentRole === "conductor"
                      ? t.common.conductorMode
                      : t.common.choristerMode}
                  </p>
                  {currentRole === "chorister" && (
                    <p className="text-xs text-[#4B5563] mt-0.5">
                      {t.navV3.yourVoice}:{" "}
                      <span className="font-semibold text-[#111827]">
                        {profile.voiceName || t.navV3.noVoiceSelected}
                      </span>
                    </p>
                  )}
                </div>

                {currentRole === "chorister" && (
                  <Link
                    href="/bem-vindo"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="min-h-[44px] flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#111827] hover:bg-[#EEF0EF]"
                  >
                    <Music className="w-4 h-4 text-[#1F6B4A]" aria-hidden="true" />
                    <span>{t.navV3.changeVoice}</span>
                  </Link>
                )}

                {currentRole === "conductor" && (
                  <>
                    <Link
                      href="/importar"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="min-h-[44px] flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#111827] hover:bg-[#EEF0EF]"
                    >
                      <Upload className="w-4 h-4 text-[#1F6B4A]" aria-hidden="true" />
                      <span>{t.navV3.import}</span>
                    </Link>
                    <Link
                      href="/configuracoes"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="min-h-[44px] flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#111827] hover:bg-[#EEF0EF]"
                    >
                      <Settings className="w-4 h-4 text-[#1F6B4A]" aria-hidden="true" />
                      <span>{t.navV3.settings}</span>
                    </Link>
                    <Link
                      href="/lixeira"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="min-h-[44px] flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#111827] hover:bg-[#EEF0EF]"
                    >
                      <Trash2 className="w-4 h-4 text-[#1F6B4A]" aria-hidden="true" />
                      <span>{t.navV3.trash}</span>
                    </Link>
                  </>
                )}

                <div className="px-3 py-2 border-t border-[#E5E7E6]">
                  <p className="text-xs font-semibold text-[#4B5563] mb-1.5">
                    {t.navV3.language}
                  </p>
                  <div className="flex items-center gap-1" role="group" aria-label={t.navV3.language}>
                    {LOCALE_OPTIONS.map((opt) => {
                      const activeLoc = locale === opt.locale;
                      return (
                        <button
                          key={opt.locale}
                          type="button"
                          onClick={() => setLocale(opt.locale)}
                          data-testid={`lang-${opt.label.toLowerCase()}`}
                          aria-pressed={activeLoc}
                          className={`min-h-[36px] flex-1 rounded-lg px-2 text-xs font-bold transition-colors ${
                            activeLoc
                              ? "bg-[#1F6B4A] text-white"
                              : "bg-[#EEF0EF] text-[#111827] hover:bg-[#E5E7E6]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-1 border-t border-[#E5E7E6]">
                  <button
                    type="button"
                    role="menuitem"
                    data-testid="role-toggle"
                    onClick={() => {
                      setMenuOpen(false);
                      handleToggleRole();
                    }}
                    className="min-h-[44px] w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-[#1F6B4A] hover:bg-[#EAF4EE]"
                  >
                    {currentRole === "conductor" ? (
                      <>
                        <LogOut className="w-4 h-4" aria-hidden="true" />
                        <span>{t.authPin.exitConductorMode}</span>
                      </>
                    ) : (
                      <>
                        <LogIn className="w-4 h-4" aria-hidden="true" />
                        <span>{t.common.conductorMode}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <nav
          aria-label="Navegação móvel"
          className="md:hidden bg-white flex items-center px-2"
        >
          <Link href="/" className={mobileTabClass(active === "home")}>
            {t.navV3.home}
          </Link>
          {currentRole === "conductor" ? (
            <>
              <Link
                href="/apresentacoes"
                className={mobileTabClass(active === "presentations")}
              >
                {t.navV3.presentations}
              </Link>
              <Link
                href="/biblioteca"
                className={mobileTabClass(active === "library" || active === "import")}
              >
                {t.navV3.library}
              </Link>
            </>
          ) : (
            <Link
              href="/repertorio"
              className={mobileTabClass(active === "repertoire")}
            >
              {t.navV3.repertoire}
            </Link>
          )}
          <Link href="/recados" className={mobileTabClass(active === "notices")}>
            {t.navV3.notices}
          </Link>
        </nav>
      </header>

      <OfflineBanner />

      <PinModal
        open={pinModalOpen}
        expiredWarning={expiredWarning}
        onClose={() => {
          setPinModalOpen(false);
          setExpiredWarning(false);
        }}
        onSuccess={() => {
          setConductorAuthenticated();
          setPinModalOpen(false);
          setExpiredWarning(false);
        }}
      />
    </>
  );
}
