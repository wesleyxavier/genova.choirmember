import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/context";
import { resetClientSessionForTests } from "@/presentation/hooks/use-user-role";
import { RouteGuard } from "./RouteGuard";

function Where({ label }: { label: string }) {
  const location = useLocation();
  return <div data-testid="screen">{`${label}:${location.pathname}${location.search}`}</div>;
}

function renderAt(entry: string) {
  render(
    <I18nProvider>
      <MemoryRouter initialEntries={[entry]}>
        <RouteGuard>
          <Routes>
            <Route path="/" element={<Where label="home" />} />
            <Route path="/entrar" element={<Where label="login" />} />
            <Route path="/gerenciar" element={<Where label="manage" />} />
            <Route path="/lixeira" element={<Where label="trash" />} />
            <Route path="/repertorio" element={<Where label="repertoire" />} />
          </Routes>
        </RouteGuard>
      </MemoryRouter>
    </I18nProvider>
  );
}

function mockSession(body: unknown, status = 200) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }))
  );
}

beforeEach(() => {
  resetClientSessionForTests();
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("RouteGuard (UC-07)", () => {
  it("sends a visitor without a session to /entrar?next=...", async () => {
    mockSession({ authenticated: false });
    renderAt("/gerenciar");

    await waitFor(() =>
      expect(screen.getByTestId("screen").textContent).toBe("login:/entrar?next=%2Fgerenciar")
    );
  });

  it("sends a chorister from /lixeira to the home", async () => {
    mockSession({ authenticated: true, role: "chorister", mode: "chorister" });
    renderAt("/lixeira");

    await waitFor(() => expect(screen.getByTestId("screen").textContent).toBe("home:/"));
  });

  it("lets a conductor open a conductor route", async () => {
    mockSession({ authenticated: true, role: "conductor", mode: "conductor" });
    renderAt("/gerenciar");

    await waitFor(() => expect(screen.getByTestId("screen").textContent).toBe("manage:/gerenciar"));
  });

  it("lets a chorister open the repertoire", async () => {
    mockSession({ authenticated: true, role: "chorister", mode: "chorister" });
    renderAt("/repertorio");

    await waitFor(() => expect(screen.getByTestId("screen").textContent).toBe("repertoire:/repertorio"));
  });

  it("sends a signed-in user from /entrar to the next route", async () => {
    mockSession({ authenticated: true, role: "conductor", mode: "conductor" });
    renderAt("/entrar?next=%2Fgerenciar");

    await waitFor(() => expect(screen.getByTestId("screen").textContent).toBe("manage:/gerenciar"));
  });

  it("uses the last confirmed session when the network is down", async () => {
    window.localStorage.setItem(
      "choirmember_session_snapshot_v1",
      JSON.stringify({ authenticated: true, role: "chorister", mode: "chorister" })
    );
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    renderAt("/repertorio");

    await waitFor(() => expect(screen.getByTestId("screen").textContent).toBe("repertoire:/repertorio"));
  });

  it("sends the visitor to /entrar when the network is down and no session is known", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    renderAt("/repertorio");

    await waitFor(() =>
      expect(screen.getByTestId("screen").textContent).toBe("login:/entrar?next=%2Frepertorio")
    );
  });
});
