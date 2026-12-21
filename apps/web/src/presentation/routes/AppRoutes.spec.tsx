import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetClientSessionForTests } from "@/presentation/hooks/use-user-role";
import { AppProviders } from "@/presentation/providers/AppProviders";
import { AppRoutes } from "./AppRoutes";

function renderApp(entry: string) {
  render(
    <MemoryRouter initialEntries={[entry]}>
      <AppProviders>
        <AppRoutes />
      </AppProviders>
    </MemoryRouter>
  );
}

beforeEach(() => {
  resetClientSessionForTests();
  window.localStorage.clear();
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false })));
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response(JSON.stringify({ authenticated: false }), { status: 401 }))
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AppRoutes (UC-07)", () => {
  it.each(["/gerenciar", "/lixeira", "/importar/abc/progresso", "/recados", "/"])(
    "opens the login screen for a visitor at %s",
    async (path) => {
      renderApp(path);
      expect(await screen.findByTestId("login-screen")).toBeTruthy();
    }
  );

  it("sends an unknown path to the login screen when there is no session", async () => {
    renderApp("/nao-existe");
    await waitFor(() => expect(screen.getByTestId("login-screen")).toBeTruthy());
  });

  it("allows public access to /entrar/callback without redirecting to login", async () => {
    renderApp("/entrar/callback");
    expect(await screen.findByTestId("social-callback-screen")).toBeTruthy();
  });
});
