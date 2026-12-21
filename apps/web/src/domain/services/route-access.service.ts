import type { SessionSnapshot } from "../entities/session";

export type RouteAccessDecision =
  | { kind: "allow" }
  | { kind: "redirect"; to: string };

export const LOGIN_PATH = "/entrar";
export const LOGIN_CALLBACK_PATH = "/entrar/callback";

const CONDUCTOR_ONLY_PREFIXES = [
  "/biblioteca",
  "/importar",
  "/configuracoes",
  "/lixeira",
  "/gerenciar",
];

/** `/apresentacoes` (the list) is for conductors. `/apresentacoes/:id` is open to choristers. */
export function isConductorOnlyPath(pathname: string): boolean {
  if (pathname === "/apresentacoes") return true;
  return CONDUCTOR_ONLY_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

/** Accepts only a local path. Anything else (external, protocol-relative, login) becomes `/`. */
export function resolveSafeNextPath(next: string | null | undefined): string {
  const value = next ?? "";
  if (value.startsWith("/") && !value.startsWith("//") && !value.startsWith(LOGIN_PATH)) {
    return value;
  }
  return "/";
}

export function buildLoginPath(target: string): string {
  return target && target !== "/"
    ? `${LOGIN_PATH}?next=${encodeURIComponent(target)}`
    : LOGIN_PATH;
}

/**
 * Navigation guard. It only improves the experience: the API validates the session and the
 * role on every request, so a user who skips this guard still gets 401 or 403.
 */
export function resolveRouteAccess(input: {
  pathname: string;
  search: string;
  session: SessionSnapshot;
}): RouteAccessDecision {
  const { pathname, search, session } = input;

  if (pathname === LOGIN_CALLBACK_PATH) {
    return { kind: "allow" };
  }

  if (pathname === LOGIN_PATH) {
    if (session.authenticated) {
      const next = new URLSearchParams(search).get("next");
      return { kind: "redirect", to: resolveSafeNextPath(next) };
    }
    return { kind: "allow" };
  }

  if (!session.authenticated) {
    return { kind: "redirect", to: buildLoginPath(`${pathname}${search}`) };
  }

  if (isConductorOnlyPath(pathname) && session.mode !== "conductor") {
    return { kind: "redirect", to: "/" };
  }

  return { kind: "allow" };
}
