import { BRAND_LOGO_MARKUP, BRAND_LOGO_VIEW_BOX } from "./brand-logo-markup";

export function BrandLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox={BRAND_LOGO_VIEW_BOX}
      className={className}
      aria-hidden="true"
      focusable="false"
      data-testid="brand-logo"
      dangerouslySetInnerHTML={{ __html: BRAND_LOGO_MARKUP }}
    />
  );
}
