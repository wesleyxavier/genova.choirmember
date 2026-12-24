import { useI18n } from "@/i18n/use-i18n";
import { useRefreshStatus } from "@/presentation/hooks/use-refresh-status";

/**
 * Thin bar on the bottom edge of the header. It shows while a background revalidation runs and
 * never moves the layout (absolute position, no height of its own in the flow).
 */
export function RefreshBar() {
  const inFlight = useRefreshStatus();
  const { t } = useI18n();

  if (inFlight === 0) return null;

  return (
    <div
      role="progressbar"
      aria-label={t.states.refreshing}
      data-testid="refresh-bar"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] overflow-hidden"
    >
      <div className="refresh-bar-indicator h-full w-1/3 bg-[#2F7D5B]" />
    </div>
  );
}
