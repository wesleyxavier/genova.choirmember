import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/context";
import { InMemorySessionStateStore } from "@/infrastructure/session/session-state.store";
import type { SessionWorkerClientOptions } from "@/infrastructure/session/session-worker.client";
import {
  getClientSession,
  resetClientSessionForTests,
  setSessionAuthenticated,
} from "@/presentation/hooks/use-user-role";
import { SessionLifecycle } from "./SessionLifecycle";

function Where() {
  const location = useLocation();
  return <div data-testid="where">{`${location.pathname}${location.search}`}</div>;
}

function setup(options: { store?: InMemorySessionStateStore; logout?: () => Promise<void> } = {}) {
  let emit: SessionWorkerClientOptions["onResponse"] = () => undefined;
  const client = { notifyUserAction: vi.fn(), dispose: vi.fn() };
  const createWorkerClient = vi.fn((clientOptions: SessionWorkerClientOptions) => {
    emit = clientOptions.onResponse;
    return client;
  });
  const store = options.store ?? new InMemorySessionStateStore();

  render(
    <I18nProvider>
      <MemoryRouter initialEntries={["/gerenciar"]}>
        <SessionLifecycle createWorkerClient={createWorkerClient} store={store} logout={options.logout} />
        <Routes>
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>
  );

  return { client, createWorkerClient, store, emit: (response: Parameters<typeof emit>[0]) => act(() => emit(response)) };
}

beforeEach(() => {
  resetClientSessionForTests();
  window.localStorage.clear();
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false })));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("SessionLifecycle (UC-03, UC-04)", () => {
  it("does not start the worker without a session", () => {
    const { createWorkerClient } = setup();
    expect(createWorkerClient).not.toHaveBeenCalled();
  });

  it("starts the worker with the client mode once someone signs in", async () => {
    const { createWorkerClient } = setup();

    act(() => setSessionAuthenticated("conductor", "conductor"));

    await waitFor(() => expect(createWorkerClient).toHaveBeenCalledOnce());
    expect(createWorkerClient.mock.calls[0][0]).toMatchObject({ clientMode: "web", apiBaseUrl: "" });
  });

  it("sends a user action to the worker, at most once per throttle window", async () => {
    const { client } = setup();
    act(() => setSessionAuthenticated("conductor", "conductor"));
    await waitFor(() => expect(screen.queryByTestId("where")).toBeTruthy());

    fireEvent.pointerDown(window);
    fireEvent.keyDown(window, { key: "a" });

    expect(client.notifyUserAction).toHaveBeenCalledTimes(1);
  });

  it("opens /entrar?expired=1 when the worker reports an expired session", async () => {
    const { emit } = setup();
    act(() => setSessionAuthenticated("conductor", "conductor"));

    emit({ type: "sessionExpired" });

    await waitFor(() => expect(screen.getByTestId("where").textContent).toBe("/entrar?expired=1"));
    expect(getClientSession().authenticated).toBe(false);
  });

  it("keeps the new expiresAt when the worker reports a renewal", async () => {
    const { emit } = setup();
    act(() => setSessionAuthenticated("chorister", "chorister"));

    emit({ type: "renewed", expiresAt: 1_900_000_000_000 });

    await waitFor(() => expect(getClientSession().expiresAt).toBe(1_900_000_000_000));
  });

  it("locks the screen when the worker reports pendingLogout", async () => {
    const { emit } = setup();
    act(() => setSessionAuthenticated("conductor", "conductor"));

    emit({ type: "pendingLogout" });

    expect(await screen.findByTestId("session-lock-overlay")).toBeTruthy();
  });

  it("shows the lock again after a reload when pendingLogout is stored", async () => {
    const store = new InMemorySessionStateStore();
    await store.setPendingLogout(true);
    setup({ store });

    expect(await screen.findByTestId("session-lock-overlay")).toBeTruthy();
  });

  it("on retry calls logout, clears the flag and opens /entrar?expired=1", async () => {
    const store = new InMemorySessionStateStore();
    await store.setPendingLogout(true);
    const logout = vi.fn().mockResolvedValue(undefined);
    setup({ store, logout });
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);

    fireEvent.click(await screen.findByTestId("session-lock-retry"));

    await waitFor(() => expect(screen.getByTestId("where").textContent).toBe("/entrar?expired=1"));
    expect(logout).toHaveBeenCalledOnce();
    expect(await store.isPendingLogout()).toBe(false);
    expect(screen.queryByTestId("session-lock-overlay")).toBeNull();
  });
});
