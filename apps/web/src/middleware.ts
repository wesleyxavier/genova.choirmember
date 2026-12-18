import { NextRequest, NextResponse } from "next/server";
import { readAuthSessionFromRequest } from "@/server/auth/session-edge";

const CONDUCTOR_ONLY_PREFIXES = [
  "/biblioteca",
  "/importar",
  "/configuracoes",
  "/lixeira",
  "/gerenciar",
];

function isConductorOnlyPath(pathname: string): boolean {
  if (pathname === "/apresentacoes") return true;
  return CONDUCTOR_ONLY_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function resolveSafeNextParam(request: NextRequest): string {
  const next = request.nextUrl.searchParams.get("next") ?? "";
  if (next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/entrar")) {
    return next;
  }
  return "/";
}

function redirectSameOrigin(request: NextRequest, pathAndQuery: string): NextResponse {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const protocol =
    request.headers.get("x-forwarded-proto") ??
    request.nextUrl.protocol.replace(":", "") ??
    "http";
  const baseOrigin = host ? `${protocol}://${host}` : request.nextUrl.origin;
  return NextResponse.redirect(new URL(pathAndQuery, baseOrigin));
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const session = await readAuthSessionFromRequest(request);

  if (pathname === "/entrar") {
    if (session.authenticated) {
      return redirectSameOrigin(request, resolveSafeNextParam(request));
    }
    return NextResponse.next();
  }

  if (!session.authenticated) {
    const target = `${pathname}${search}`;
    const loginPath =
      target && target !== "/"
        ? `/entrar?next=${encodeURIComponent(target)}`
        : "/entrar";
    return redirectSameOrigin(request, loginPath);
  }

  if (isConductorOnlyPath(pathname) && session.mode !== "conductor") {
    return redirectSameOrigin(request, "/");
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|sw\\.js|manifest\\.webmanifest|favicon\\.ico|icons/|.*\\..*).*)",
  ],
};

