import type { ReactNode } from "react";
import { I18nProvider } from "@/i18n/context";
import { ConfirmDialogHost } from "@/presentation/components/molecules/ConfirmDialog";
import { ChoristerOfflineSync } from "@/presentation/components/organisms/ChoristerOfflineSync";
import { SessionLifecycle } from "@/presentation/components/organisms/SessionLifecycle";

/** Everything the screens share: language, confirm dialogs, session lifecycle, offline sync. */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <>
      <I18nProvider>
        {children}
        <ConfirmDialogHost />
        <SessionLifecycle />
      </I18nProvider>
      <ChoristerOfflineSync />
    </>
  );
}
