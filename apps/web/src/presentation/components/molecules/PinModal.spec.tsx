import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/context";
import * as socialAuthModule from "@/infrastructure/auth/google-oauth";
import { resetRuntimeConfig } from "@/infrastructure/config/runtime-config";
import { PinModal } from "./PinModal";

function renderModal(open = true) {
  return render(
    <I18nProvider>
      <PinModal open={open} expiredWarning onClose={vi.fn()} onSuccess={vi.fn()} />
    </I18nProvider>
  );
}

beforeEach(() => {
  resetRuntimeConfig();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("PinModal social auth", () => {
  it("hides the Google button when socialAuth is disabled", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            apiBaseUrl: "",
            socialAuth: { enabled: false },
          }),
          { status: 200 }
        )
      )
    );
    renderModal();

    await waitFor(() => expect(screen.queryByTestId("google-login-button")).toBeNull());
    expect(screen.getByTestId("login-email")).toBeTruthy();
    expect(screen.getByTestId("pin-input")).toBeTruthy();
  });

  it("shows the Google button when socialAuth is enabled and preserves current path", async () => {
    window.history.replaceState({}, "", "/biblioteca?filtro=pendente");
    const startSpy = vi.spyOn(socialAuthModule, "startGoogleOAuth").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            apiBaseUrl: "",
            socialAuth: {
              enabled: true,
              provider: "google",
            },
          }),
          { status: 200 }
        )
      )
    );
    renderModal();

    const button = await screen.findByTestId("google-login-button");
    fireEvent.click(button);

    expect(startSpy).toHaveBeenCalledWith("/biblioteca?filtro=pendente");
  });
});
