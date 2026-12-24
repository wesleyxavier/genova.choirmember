import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { I18nContext } from "@/i18n/context";
import { enUS } from "@/i18n/locales/en-US";
import { esES } from "@/i18n/locales/es-ES";
import { ptBR } from "@/i18n/locales/pt-BR";
import type { Translations } from "@/i18n/types";
import { refreshStatusStore } from "@/infrastructure/cache/refresh-status.store";
import { RefreshBar } from "./RefreshBar";

beforeEach(() => refreshStatusStore.reset());
afterEach(() => cleanup());

function renderBar(t: Translations = ptBR) {
  return render(
    <I18nContext.Provider value={{ locale: "pt-BR", setLocale: () => {}, t }}>
      <RefreshBar />
    </I18nContext.Provider>
  );
}

describe("RefreshBar", () => {
  it("is absent with no revalidation in flight", () => {
    renderBar();
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("shows while the counter is above zero and hides at zero", () => {
    renderBar();
    act(() => refreshStatusStore.begin());
    expect(screen.getByRole("progressbar")).toBeTruthy();
    act(() => refreshStatusStore.begin());
    act(() => refreshStatusStore.end());
    expect(screen.getByRole("progressbar")).toBeTruthy();
    act(() => refreshStatusStore.end());
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("is absolute and 3 px high, so it does not shift the layout", () => {
    renderBar();
    act(() => refreshStatusStore.begin());
    const bar = screen.getByRole("progressbar");
    expect(bar.className).toContain("absolute");
    expect(bar.className).toContain("h-[3px]");
    expect(bar.className).toContain("pointer-events-none");
    expect(bar.firstElementChild?.className).toContain("bg-[#2F7D5B]");
  });

  it.each([
    ["pt-BR", ptBR, "Atualizando…"],
    ["en-US", enUS, "Updating…"],
    ["es-ES", esES, "Actualizando…"],
  ])("has the accessible name in %s", (_locale, dictionary, name) => {
    renderBar(dictionary);
    act(() => refreshStatusStore.begin());
    expect(screen.getByRole("progressbar", { name })).toBeTruthy();
  });
});
