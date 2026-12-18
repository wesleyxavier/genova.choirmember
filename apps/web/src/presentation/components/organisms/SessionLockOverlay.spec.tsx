import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/context";
import { SessionLockOverlay } from "./SessionLockOverlay";

afterEach(() => cleanup());

function renderOverlay(props: Partial<React.ComponentProps<typeof SessionLockOverlay>> = {}) {
  const logout = vi.fn().mockResolvedValue(undefined);
  const onLoggedOut = vi.fn();
  render(
    <I18nProvider>
      <SessionLockOverlay open logout={logout} onLoggedOut={onLoggedOut} isOnline={() => true} {...props} />
    </I18nProvider>
  );
  return { logout, onLoggedOut };
}

describe("SessionLockOverlay (UC-03)", () => {
  it("renders nothing when closed", () => {
    renderOverlay({ open: false });
    expect(screen.queryByTestId("session-lock-overlay")).toBeNull();
  });

  it("shows the lock message in the dialog layer", () => {
    renderOverlay();
    const dialog = screen.getByRole("dialog");
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.className).toContain("fixed inset-0 z-50 bg-black/45");
    expect(screen.getByText("Sem conexão há muito tempo")).toBeTruthy();
    expect(screen.getByTestId("session-lock-retry").textContent).toBe("Tentar novamente");
  });

  it("calls logout and goes on when the user tries again with a connection", async () => {
    const { logout, onLoggedOut } = renderOverlay();

    fireEvent.click(screen.getByTestId("session-lock-retry"));

    await waitFor(() => expect(onLoggedOut).toHaveBeenCalledOnce());
    expect(logout).toHaveBeenCalledOnce();
  });

  it("does not close with Esc or with a click outside", () => {
    const { logout, onLoggedOut } = renderOverlay();

    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(screen.getByTestId("session-lock-overlay"));

    expect(screen.getByTestId("session-lock-overlay")).toBeTruthy();
    expect(logout).not.toHaveBeenCalled();
    expect(onLoggedOut).not.toHaveBeenCalled();
  });

  it("waits while the network is down", () => {
    const { logout } = renderOverlay({ isOnline: () => false });

    fireEvent.click(screen.getByTestId("session-lock-retry"));

    expect(logout).not.toHaveBeenCalled();
  });

  it("logs out by itself when the network comes back", async () => {
    const { logout, onLoggedOut } = renderOverlay();

    fireEvent(window, new Event("online"));

    await waitFor(() => expect(onLoggedOut).toHaveBeenCalledOnce());
    expect(logout).toHaveBeenCalledOnce();
  });

  it("keeps the lock and enables the button again when logout fails", async () => {
    const logout = vi.fn().mockRejectedValue(new Error("server down"));
    const { onLoggedOut } = renderOverlay({ logout });

    fireEvent.click(screen.getByTestId("session-lock-retry"));

    await waitFor(() => expect(logout).toHaveBeenCalledOnce());
    await waitFor(() =>
      expect((screen.getByTestId("session-lock-retry") as HTMLButtonElement).disabled).toBe(false)
    );
    expect(onLoggedOut).not.toHaveBeenCalled();
    expect(screen.getByTestId("session-lock-overlay")).toBeTruthy();
  });

  it("shows the closing label while the logout runs", async () => {
    let finish: () => void = () => undefined;
    const logout = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    renderOverlay({ logout });

    fireEvent.click(screen.getByTestId("session-lock-retry"));

    await waitFor(() => expect(screen.getByTestId("session-lock-retry").textContent).toBe("Encerrando…"));
    expect((screen.getByTestId("session-lock-retry") as HTMLButtonElement).disabled).toBe(true);
    finish();
  });
});
