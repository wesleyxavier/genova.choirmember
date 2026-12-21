import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/context";
import { resetRuntimeConfig, setRuntimeConfig } from "@/infrastructure/config/runtime-config";
import * as socialAuthModule from "@/infrastructure/auth/appwrite-social-auth";
import { resetClientSessionForTests } from "@/presentation/hooks/use-user-role";
import LoginPage from "./LoginPage";

function Where() {
  const location = useLocation();
  return <div data-testid="where">{`${location.pathname}${location.search}`}</div>;
}

function renderLogin(entry = "/entrar") {
  render(
    <I18nProvider>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/entrar" element={<LoginPage />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>
  );
}

function fillAndSubmit() {
  fireEvent.change(screen.getByTestId("login-email"), { target: { value: "regente@teste.local" } });
  fireEvent.change(screen.getByTestId("pin-input"), { target: { value: "minha-senha" } });
  fireEvent.click(screen.getByTestId("pin-submit"));
}

function stubMatchMedia(standalone: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({ matches: standalone && query === "(display-mode: standalone)" }))
  );
}

beforeEach(() => {
  resetClientSessionForTests();
  resetRuntimeConfig();
  setRuntimeConfig({
    apiBaseUrl: "",
    defaultCoralSlug: "ipb-jardim-alvorada",
    socialAuth: { enabled: false, endpoint: null, projectId: null },
  });
  window.localStorage.clear();
  window.sessionStorage.clear();
  stubMatchMedia(false);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("LoginPage (UC-01, UC-03, UC-04)", () => {
  it("labels the secret field as Senha", () => {
    renderLogin();
    expect(screen.getByLabelText("Senha")).toBeTruthy();
    expect(screen.queryByLabelText(/PIN/i)).toBeNull();
  });

  it("shows the session expired notice only with ?expired=1", () => {
    renderLogin("/entrar?expired=1");
    expect(screen.getByTestId("session-expired-notice").textContent).toContain("Sessão expirada");
    cleanup();

    renderLogin("/entrar");
    expect(screen.queryByTestId("session-expired-notice")).toBeNull();
  });

  it("does not show the notice for other values of the parameter", () => {
    renderLogin("/entrar?expired=0");
    expect(screen.queryByTestId("session-expired-notice")).toBeNull();
  });

  it("sends client_mode web and a device_id on login", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ authenticated: true, role: "conductor", mode: "conductor" })));
    vi.stubGlobal("fetch", fetchMock);
    renderLogin();

    fillAndSubmit();

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(init.body as string);
    expect(url).toBe("/api/auth/login");
    expect(body).toMatchObject({ email: "regente@teste.local", pin: "minha-senha", client_mode: "web" });
    expect(body.device_id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  });

  it("sends client_mode pwa_standalone when the app runs installed", async () => {
    stubMatchMedia(true);
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ authenticated: false }), { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);
    renderLogin();

    fillAndSubmit();

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const body = JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string);
    expect(body.client_mode).toBe("pwa_standalone");
  });

  it("reuses the same device_id on the next login", async () => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response("{}", { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);
    renderLogin();
    fillAndSubmit();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    cleanup();
    renderLogin();
    fillAndSubmit();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    const ids = fetchMock.mock.calls.map(
      (call) => JSON.parse((call as [string, RequestInit])[1].body as string).device_id
    );
    expect(ids[0]).toBe(ids[1]);
  });

  it("shows the waiting time when the API answers 429", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ retryAfterSeconds: 42 }), { status: 429 }))
    );
    renderLogin();

    fillAndSubmit();

    const message = await screen.findByTestId("pin-blocked-message");
    expect(message.textContent).toContain("42");
  });

  it("goes to the safe next route after a login", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ authenticated: true, role: "conductor", mode: "conductor" })))
    );
    renderLogin("/entrar?next=%2Fgerenciar");

    fillAndSubmit();

    expect((await screen.findByTestId("where")).textContent).toBe("/gerenciar");
  });

  it("ignores an external next route", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ authenticated: true, role: "conductor", mode: "conductor" })))
    );
    renderLogin("/entrar?next=%2F%2Fevil.com");

    fillAndSubmit();

    expect((await screen.findByTestId("where")).textContent).toBe("/");
  });

  it("hides the Google button when socialAuth is disabled", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            apiBaseUrl: "",
            socialAuth: { enabled: false, endpoint: null, projectId: null },
          }),
          { status: 200 }
        )
      )
    );
    renderLogin();

    await waitFor(() => expect(screen.queryByTestId("google-login-button")).toBeNull());
    expect(screen.getByTestId("login-email")).toBeTruthy();
  });

  it("shows the Google button when socialAuth is enabled and starts OAuth", async () => {
    resetRuntimeConfig();
    const startSpy = vi.spyOn(socialAuthModule, "startGoogleOAuth").mockImplementation(() => {});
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
    renderLogin("/entrar?next=%2Fgerenciar");

    const button = await screen.findByTestId("google-login-button");
    fireEvent.click(button);

    expect(startSpy).toHaveBeenCalledWith(
      {
        enabled: true,
        endpoint: "https://cloud.appwrite.io/v1",
        projectId: "proj-1",
      },
      "/gerenciar"
    );
    startSpy.mockRestore();
  });

  it("renders SocialAccessNotice when socialError=MEMBER_NOT_ALLOWED is in query string", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ apiBaseUrl: "" }))));
    renderLogin("/entrar?socialError=MEMBER_NOT_ALLOWED&email=visitante%40gmail.com");

    const notice = await screen.findByTestId("social-access-notice");
    expect(notice.textContent).toContain("visitante@gmail.com");
  });
});
