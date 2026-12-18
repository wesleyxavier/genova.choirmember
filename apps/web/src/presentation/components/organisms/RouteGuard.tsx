import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { resolveRouteAccess } from "@/domain/services/route-access.service";
import { useI18n } from "@/i18n/use-i18n";
import { useRouteSession } from "@/presentation/hooks/use-route-session";

/**
 * Sends the visitor to the right screen: the login without a session, the home for a
 * chorister on a conductor route. It is only navigation. The API checks the session
 * and the role again on every call.
 */
export function RouteGuard({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const location = useLocation();
  const { ready, session } = useRouteSession(location.pathname);

  if (!ready) {
    return (
      <div
        aria-label={t.common.loading}
        className="min-h-screen bg-[#F6F7F6] flex items-center justify-center p-4"
      >
        <div className="w-full max-w-md h-64 rounded-2xl border border-[#E5E7E6] bg-white animate-pulse" />
      </div>
    );
  }

  const decision = resolveRouteAccess({
    pathname: location.pathname,
    search: location.search,
    session,
  });

  if (decision.kind === "redirect") {
    return <Navigate to={decision.to} replace />;
  }

  return <>{children}</>;
}
