import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/context";
import * as socialAuthModule from "@/infrastructure/auth/appwrite-social-auth";
import { resetRuntimeConfig } from "@/infrastructure/config/runtime-config";
import * as socialLoginApi from "@/infrastructure/session/social-login.api";
import { resetClientSessionForTests } from "@/presentation/hooks/use-user-role";
import SocialCallbackPage from "./SocialCallbackPage";

function Where() {
  const location = useLocation();
  return <div data-testid="where">{`${location.pathname}${location.search}`}</div>;
}

function renderCallback(entry: string) {
  render(
    <I18nProvider>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/entrar/callback" element={<SocialCallbackPage />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>
  );
}

beforeEach(() => {
  resetClientSessionForTests();
  resetRuntimeConfig();
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          apiBaseUrl: "",
          socialAuth: {
            enabled: true,
            endpoint: "https://cloud.appwrite.io/v1",
            projectId: "proj-1",
          },
        }),
        { status: 200 }
      )
    )
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("SocialCallbackPage", () => {
  it("strips token params, exchanges JWT, cleans up Appwrite session and navigates to next", async () => {
    window.sessionStorage.setItem(socialAuthModule.SOCIAL_NEXT_STORAGE_KEY, "/gerenciar");
    const replaceSpy = vi.spyOn(window.history, "replaceState");
    const completeSpy = vi
      .spyOn(socialAuthModule, "completeGoogleOAuth")
      .mockResolvedValue("appwrite-jwt");
    const cleanupSpy = vi
      .spyOn(socialAuthModule, "cleanupAppwriteSession")
      .mockResolvedValue(undefined);
    vi.spyOn(socialLoginApi, "postSocialLogin").mockResolvedValue(
      new Response(
        JSON.stringify({ authenticated: true, role: "conductor", mode: "conductor" }),
        { status: 200 }
      )
    );

    renderCallback("/entrar/callback?userId=u123&secret=s456");

    expect(await screen.findByTestId("where")).toBeTruthy();
    expect(screen.getByTestId("where").textContent).toBe("/gerenciar");
    expect(replaceSpy).toHaveBeenCalledWith({}, "", "/entrar/callback");
    expect(completeSpy).toHaveBeenCalledOnce();
    expect(cleanupSpy).toHaveBeenCalledOnce();
  });

  it("shows MEMBER_NOT_ALLOWED notice with email on 403", async () => {
    vi.spyOn(socialAuthModule, "completeGoogleOAuth").mockResolvedValue("appwrite-jwt");
    const cleanupSpy = vi
      .spyOn(socialAuthModule, "cleanupAppwriteSession")
      .mockResolvedValue(undefined);
    vi.spyOn(socialLoginApi, "postSocialLogin").mockResolvedValue(
      new Response(
        JSON.stringify({
          code: "MEMBER_NOT_ALLOWED",
          email: "visitante@gmail.com",
          error: "Not allowed",
        }),
        { status: 403 }
      )
    );

    renderCallback("/entrar/callback?userId=u1&secret=s1");

    const notice = await screen.findByTestId("social-access-notice");
    expect(notice.textContent).toContain("visitante@gmail.com");
    expect(cleanupSpy).toHaveBeenCalledOnce();
    expect(screen.getByTestId("social-back-to-login")).toBeTruthy();
  });

  it("shows EMAIL_NOT_VERIFIED notice on 403", async () => {
    vi.spyOn(socialAuthModule, "completeGoogleOAuth").mockResolvedValue("appwrite-jwt");
    vi.spyOn(socialAuthModule, "cleanupAppwriteSession").mockResolvedValue(undefined);
    vi.spyOn(socialLoginApi, "postSocialLogin").mockResolvedValue(
      new Response(JSON.stringify({ code: "EMAIL_NOT_VERIFIED" }), { status: 403 })
    );

    renderCallback("/entrar/callback?userId=u1&secret=s1");

    const notice = await screen.findByTestId("social-access-notice");
    expect(notice.textContent).toContain("verificado");
  });

  it("shows provider unavailable notice on 502", async () => {
    vi.spyOn(socialAuthModule, "completeGoogleOAuth").mockResolvedValue("appwrite-jwt");
    vi.spyOn(socialAuthModule, "cleanupAppwriteSession").mockResolvedValue(undefined);
    vi.spyOn(socialLoginApi, "postSocialLogin").mockResolvedValue(
      new Response(JSON.stringify({ error: "unavailable" }), { status: 502 })
    );

    renderCallback("/entrar/callback?userId=u1&secret=s1");

    const notice = await screen.findByTestId("social-access-notice");
    expect(notice.textContent).toContain("indisponível");
  });

  it("shows error notice when callback params are missing", async () => {
    renderCallback("/entrar/callback");

    await waitFor(() => expect(screen.getByTestId("social-access-notice")).toBeTruthy());
    expect(screen.getByTestId("social-access-notice").textContent).toContain("inválido");
  });
});
