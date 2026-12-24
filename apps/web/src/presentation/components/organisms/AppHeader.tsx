
import Link from "@/presentation/components/atoms/AppLink";
import { useEffect, useState } from "react";
import {
  OPEN_PIN_MODAL_EVENT,
  setConductorAuthenticated,
  useUserRole,
} from "@/presentation/hooks/use-user-role";
import type { UserRole } from "@/domain/constants/choir.constants";
import { useI18n } from "@/i18n/use-i18n";
import { RefreshBar } from "../atoms/RefreshBar";
import { BrandLogo } from "../atoms/menu/BrandLogo";
import { buildNavItems, type NavTab } from "../atoms/menu/menu-nav-items";
import { DesktopNav } from "../molecules/menu/DesktopNav";
import { MobileNavTabs } from "../molecules/menu/MobileNavTabs";
import { ProfileMenu } from "../molecules/menu/ProfileMenu";
import { OfflineBanner } from "../molecules/OfflineBanner";
import { PinModal } from "../molecules/PinModal";
import { UpdatedAlert } from "../molecules/UpdatedAlert";

interface AppHeaderProps {
  active: NavTab;
  /** Stored choir name, used as the accessible name of the logo. */
  title?: string;
  role?: UserRole;
  onToggleRole?: () => void;
  /** The first-access screen has no section links, only the logo and the avatar menu. */
  showNavigation?: boolean;
}

function usePinModalRequest() {
  const [open, setOpen] = useState(false);
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    const onRequest = (event: Event) => {
      const detail = (event as CustomEvent<{ expired?: boolean } | null>).detail;
      setExpired(Boolean(detail?.expired));
      setOpen(true);
    };
    window.addEventListener(OPEN_PIN_MODAL_EVENT, onRequest);
    return () => window.removeEventListener(OPEN_PIN_MODAL_EVENT, onRequest);
  }, []);

  const close = () => {
    setOpen(false);
    setExpired(false);
  };
  return { open, expired, close };
}

export function AppHeader({
  active,
  title,
  role,
  onToggleRole,
  showNavigation = true,
}: AppHeaderProps) {
  const [hookRole, hookToggleRole] = useUserRole();
  const { t } = useI18n();
  const pin = usePinModalRequest();

  const currentRole = role ?? hookRole;
  const items = buildNavItems(currentRole, active, t.navV3);
  const brandName = (active === "home" && title) || t.common.choirName;

  return (
    <>
      <header
        className={`sticky top-0 z-40 border-b border-[#E5E7E6] bg-white px-4 pt-3 text-[#111827] md:p-0 ${
          showNavigation ? "" : "pb-3"
        }`}
      >
        <div className="mx-auto flex h-11 max-w-[1248px] items-center gap-2.5 md:h-16 md:gap-4 md:px-6 lg:gap-8">
          <Link href="/" className="flex h-11 shrink-0 items-center rounded-[8px]">
            <BrandLogo className="block h-[30px] w-[133.33px] md:h-[38px] md:w-[168.89px]" />
            <span className="sr-only">{brandName}</span>
          </Link>

          {showNavigation && <DesktopNav items={items} label={t.navV3.mainNavLabel} />}

          <ProfileMenu role={currentRole} onToggleRole={onToggleRole ?? hookToggleRole} />
        </div>

        {showNavigation && <MobileNavTabs items={items} label={t.navV3.mobileNavLabel} />}

        <RefreshBar />
      </header>

      <OfflineBanner />

      <UpdatedAlert />

      <PinModal
        open={pin.open}
        expiredWarning={pin.expired}
        onClose={pin.close}
        onSuccess={() => {
          setConductorAuthenticated();
          pin.close();
        }}
      />
    </>
  );
}
