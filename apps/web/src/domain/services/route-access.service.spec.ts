import { describe, expect, it } from "vitest";
import { ANONYMOUS_SESSION, type SessionSnapshot } from "../entities/session";
import {
  buildLoginPath,
  isConductorOnlyPath,
  resolveRouteAccess,
  resolveSafeNextPath,
} from "./route-access.service";

const conductor: SessionSnapshot = { authenticated: true, role: "conductor", mode: "conductor" };
const chorister: SessionSnapshot = { authenticated: true, role: "chorister", mode: "chorister" };

describe("resolveRouteAccess", () => {
  it("sends a visitor without a session to /entrar with the requested route", () => {
    expect(
      resolveRouteAccess({ pathname: "/gerenciar", search: "", session: ANONYMOUS_SESSION })
    ).toEqual({ kind: "redirect", to: "/entrar?next=%2Fgerenciar" });
  });

  it("keeps the query string in the next parameter", () => {
    expect(
      resolveRouteAccess({ pathname: "/repertorio", search: "?q=a", session: ANONYMOUS_SESSION })
    ).toEqual({ kind: "redirect", to: "/entrar?next=%2Frepertorio%3Fq%3Da" });
  });

  it("sends a visitor at the home to /entrar without next", () => {
    expect(resolveRouteAccess({ pathname: "/", search: "", session: ANONYMOUS_SESSION })).toEqual({
      kind: "redirect",
      to: "/entrar",
    });
  });

  it("sends a chorister from /lixeira to the home", () => {
    expect(resolveRouteAccess({ pathname: "/lixeira", search: "", session: chorister })).toEqual({
      kind: "redirect",
      to: "/",
    });
  });

  it("sends a conductor in chorister mode away from conductor routes", () => {
    const session: SessionSnapshot = { authenticated: true, role: "conductor", mode: "chorister" };
    expect(resolveRouteAccess({ pathname: "/gerenciar", search: "", session })).toEqual({
      kind: "redirect",
      to: "/",
    });
  });

  it("allows a conductor on conductor routes", () => {
    expect(resolveRouteAccess({ pathname: "/lixeira", search: "", session: conductor })).toEqual({
      kind: "allow",
    });
  });

  it("allows a chorister on /apresentacoes/:id and /repertorio", () => {
    expect(
      resolveRouteAccess({ pathname: "/apresentacoes/abc", search: "", session: chorister })
    ).toEqual({ kind: "allow" });
    expect(resolveRouteAccess({ pathname: "/repertorio", search: "", session: chorister })).toEqual({
      kind: "allow",
    });
  });

  it("lets a visitor open /entrar", () => {
    expect(resolveRouteAccess({ pathname: "/entrar", search: "", session: ANONYMOUS_SESSION })).toEqual({
      kind: "allow",
    });
  });

  it("lets a visitor open /entrar/callback without redirecting", () => {
    expect(
      resolveRouteAccess({
        pathname: "/entrar/callback",
        search: "?userId=u1&secret=s1",
        session: ANONYMOUS_SESSION,
      })
    ).toEqual({ kind: "allow" });
    expect(
      resolveRouteAccess({
        pathname: "/entrar/callback",
        search: "?userId=u1&secret=s1",
        session: conductor,
      })
    ).toEqual({ kind: "allow" });
  });

  it("sends an authenticated user from /entrar to the safe next route", () => {
    expect(
      resolveRouteAccess({ pathname: "/entrar", search: "?next=%2Fgerenciar", session: conductor })
    ).toEqual({ kind: "redirect", to: "/gerenciar" });
    expect(
      resolveRouteAccess({ pathname: "/entrar", search: "?next=%2F%2Fevil.com", session: conductor })
    ).toEqual({ kind: "redirect", to: "/" });
  });
});

describe("resolveSafeNextPath", () => {
  it("accepts local paths only", () => {
    expect(resolveSafeNextPath("/gerenciar")).toBe("/gerenciar");
    expect(resolveSafeNextPath("//evil.com")).toBe("/");
    expect(resolveSafeNextPath("https://evil.com")).toBe("/");
    expect(resolveSafeNextPath("/entrar")).toBe("/");
    expect(resolveSafeNextPath(null)).toBe("/");
  });
});

describe("route helpers", () => {
  it("lists the conductor routes", () => {
    for (const path of ["/biblioteca", "/biblioteca/nova", "/importar/x/progresso", "/configuracoes", "/lixeira", "/gerenciar", "/apresentacoes"]) {
      expect(isConductorOnlyPath(path)).toBe(true);
    }
    for (const path of ["/", "/repertorio", "/recados", "/bem-vindo", "/apresentacoes/1"]) {
      expect(isConductorOnlyPath(path)).toBe(false);
    }
  });

  it("builds the login path", () => {
    expect(buildLoginPath("/")).toBe("/entrar");
    expect(buildLoginPath("/lixeira")).toBe("/entrar?next=%2Flixeira");
  });
});
