import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nContext } from "@/i18n/context";
import { enUS } from "@/i18n/locales/en-US";
import { esES } from "@/i18n/locales/es-ES";
import { ptBR } from "@/i18n/locales/pt-BR";
import type { Translations } from "@/i18n/types";
import { screenUpdatedStore } from "@/infrastructure/cache/screen-updated.store";
import { UpdatedAlert } from "./UpdatedAlert";

beforeEach(() => {
  vi.useFakeTimers();
  screenUpdatedStore.reset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderAlert(t: Translations = ptBR) {
  return render(
    <I18nContext.Provider value={{ locale: "pt-BR", setLocale: () => {}, t }}>
      <UpdatedAlert />
    </I18nContext.Provider>
  );
}

describe("UpdatedAlert", () => {
  it("does not show without an event", () => {
    renderAlert();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("does not show an event that happened before it mounted", () => {
    screenUpdatedStore.notify();
    renderAlert();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("shows on the event and hides after 3 s", () => {
    renderAlert();
    act(() => screenUpdatedStore.notify());
    const alert = screen.getByRole("status");
    expect(alert.textContent).toBe("Tela atualizada");

    act(() => vi.advanceTimersByTime(2999));
    expect(screen.getByRole("status")).toBeTruthy();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("restarts the 3 s when a second event arrives", () => {
    renderAlert();
    act(() => screenUpdatedStore.notify());
    act(() => vi.advanceTimersByTime(2000));
    act(() => screenUpdatedStore.notify());
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByRole("status")).toBeTruthy();
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("is not modal: no dialog role and it ignores pointer events", () => {
    renderAlert();
    act(() => screenUpdatedStore.notify());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("status").parentElement?.className).toContain("pointer-events-none");
  });

  it.each([
    ["pt-BR", ptBR, "Tela atualizada"],
    ["en-US", enUS, "Screen updated"],
    ["es-ES", esES, "Pantalla actualizada"],
  ])("has the text in %s", (_locale, dictionary, text) => {
    renderAlert(dictionary);
    act(() => screenUpdatedStore.notify());
    expect(screen.getByRole("status").textContent).toBe(text);
  });
});
