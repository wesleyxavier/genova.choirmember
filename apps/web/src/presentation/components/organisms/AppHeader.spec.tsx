import { act, cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { refreshStatusStore } from "@/infrastructure/cache/refresh-status.store";
import { screenUpdatedStore } from "@/infrastructure/cache/screen-updated.store";
import { resetClientSessionForTests } from "@/presentation/hooks/use-user-role";
import { AppProviders } from "@/presentation/providers/AppProviders";
import { AppHeader } from "./AppHeader";

function renderHeader() {
  return render(
    <MemoryRouter>
      <AppProviders>
        <AppHeader active="home" role="chorister" />
      </AppProviders>
    </MemoryRouter>
  );
}

beforeEach(() => {
  resetClientSessionForTests();
  window.localStorage.clear();
  refreshStatusStore.reset();
  screenUpdatedStore.reset();
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false })));
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 401 })));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AppHeader refresh indicator", () => {
  it("has no bar when nothing is revalidating", () => {
    renderHeader();
    expect(screen.queryByTestId("refresh-bar")).toBeNull();
  });

  it("renders the bar inside the header, on its bottom edge, without changing the header classes of the layout", () => {
    const { container } = renderHeader();
    const header = container.querySelector("header") as HTMLElement;
    const heightClassesBefore = header.className;

    act(() => refreshStatusStore.begin());

    const bar = screen.getByTestId("refresh-bar");
    expect(header.contains(bar)).toBe(true);
    expect(bar.className).toContain("absolute");
    expect(bar.className).toContain("bottom-0");
    // The header is `sticky`, which already anchors absolute children: its own classes stay the same.
    expect(header.className).toBe(heightClassesBefore);
    expect(header.className).toContain("sticky");
  });

  it("shows the updated alert outside the header", () => {
    const { container } = renderHeader();
    act(() => screenUpdatedStore.notify());
    const alert = screen.getByTestId("updated-alert");
    expect(container.querySelector("header")?.contains(alert)).toBe(false);
  });
});
