import type { AnchorHTMLAttributes, ReactNode } from "react";
import { Link as RouterLink } from "react-router";

export interface AppLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  href: string;
  replace?: boolean;
  children?: ReactNode;
}

/** In-app link. It keeps the `href` prop of the earlier screens and uses React Router underneath. */
export default function AppLink({ href, replace, children, ...rest }: AppLinkProps) {
  return (
    <RouterLink to={href} replace={replace} {...rest}>
      {children}
    </RouterLink>
  );
}
