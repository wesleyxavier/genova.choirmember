import "fake-indexeddb/auto";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { refreshStatusStore } from "@/infrastructure/cache/refresh-status.store";
import { screenUpdatedStore } from "@/infrastructure/cache/screen-updated.store";
import { replaceSnapshot } from "@/infrastructure/db/snapshot-store";
import { resetChoirDb } from "@/infrastructure/db/test-db";
import { writeSessionSnapshot } from "@/infrastructure/session/session-snapshot.storage";
import { resetClientSessionForTests } from "@/presentation/hooks/use-user-role";
import { AppProviders } from "@/presentation/providers/AppProviders";
import { jsonResponse, presentationFixture, songFixture } from "@/test-support/swr-fixtures";
import { RepertoireScreen } from "./RepertoireScreen";

const OLD = Date.now() - 120_000;

interface Gate {
  resolve: (response: Response) => void;
  promise: Promise<Response>;
}
function gate(): Gate {
  let resolve!: (response: Response) => void;
  const promise = new Promise<Response>((r) => (resolve = r));
  return { resolve, promise };
}

function stubApi(routes: { songs: () => Promise<Response>; presentations?: () => Promise<Response> }) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/auth/session")) {
        return jsonResponse({ authenticated: true, role: "chorister", mode: "chorister" });
      }
      if (url.includes("/api/songs")) return routes.songs();
      if (url.includes("/api/presentations")) {
        return routes.presentations ? routes.presentations() : jsonResponse({ presentations: [presentationFixture()] });
      }
      return new Response("{}", { status: 404 });
    })
  );
}

function renderScreen() {
  return render(
    <MemoryRouter>
      <AppProviders>
        <RepertoireScreen />
      </AppProviders>
    </MemoryRouter>
  );
}

beforeEach(async () => {
  resetClientSessionForTests();
  window.localStorage.clear();
  refreshStatusStore.reset();
  screenUpdatedStore.reset();
  writeSessionSnapshot({ authenticated: true, role: "chorister", mode: "chorister" });
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false })));
  vi.stubGlobal("scrollTo", vi.fn());
});

afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
  await resetChoirDb();
});

async function seedCache() {
  await replaceSnapshot("chorister:presentations:", [presentationFixture()], OLD);
  await replaceSnapshot("chorister:songs:", [songFixture({ id: "A", title: "Aleluia Antigo" })], OLD);
}

describe("RepertoireScreen with the SWR cache", () => {
  it("UC-01: shows the cache at once, keeps working during the bar, then swaps in place with the alert", async () => {
    await seedCache();
    const songs = gate();
    stubApi({ songs: () => songs.promise });
    renderScreen();

    // Cache first: no skeleton, the song is there while the network is pending.
    expect(await screen.findByText("Aleluia Antigo")).toBeTruthy();
    expect(screen.queryByTestId("list-skeleton")).toBeNull();
    await waitFor(() => expect(screen.getByTestId("refresh-bar")).toBeTruthy());

    // The screen is not blocked: the search works with the bar visible.
    const search = screen.getAllByRole("searchbox", { hidden: true })[0] ?? screen.getByRole("textbox");
    fireEvent.change(search, { target: { value: "zzz" } });
    expect(screen.queryByText("Aleluia Antigo")).toBeNull();
    fireEvent.change(search, { target: { value: "" } });
    expect(screen.getByText("Aleluia Antigo")).toBeTruthy();

    // The network answers: the list swaps itself, the bar goes away and the alert shows.
    await act(async () => {
      songs.resolve(
        jsonResponse({
          songs: [songFixture({ id: "A", title: "Aleluia Novo" }), songFixture({ id: "B", title: "Bendito" })],
        })
      );
    });
    expect(await screen.findByText("Aleluia Novo")).toBeTruthy();
    expect(screen.getByText("Bendito")).toBeTruthy();
    expect(screen.queryByText("Aleluia Antigo")).toBeNull();
    await waitFor(() => expect(screen.queryByTestId("refresh-bar")).toBeNull());
    expect(screen.getByTestId("updated-alert").textContent).toBe("Tela atualizada");
  });

  it("UC-02: first access shows only the skeleton, then the list, with no alert", async () => {
    const songs = gate();
    stubApi({ songs: () => songs.promise });
    renderScreen();

    expect(await screen.findByTestId("list-skeleton")).toBeTruthy();
    await act(async () => {
      songs.resolve(jsonResponse({ songs: [songFixture({ id: "A", title: "Primeira vez" })] }));
    });
    expect(await screen.findByText("Primeira vez")).toBeTruthy();
    expect(screen.queryByTestId("list-skeleton")).toBeNull();
    expect(screen.queryByTestId("updated-alert")).toBeNull();
  });

  it("UC-04: with a cache, a network failure keeps the list and shows no error", async () => {
    await seedCache();
    stubApi({
      songs: async () => new Response("boom", { status: 500 }),
      presentations: async () => new Response("boom", { status: 500 }),
    });
    renderScreen();

    expect(await screen.findByText("Aleluia Antigo")).toBeTruthy();
    await waitFor(() => expect(screen.queryByTestId("refresh-bar")).toBeNull());
    expect(screen.queryByTestId("list-error-state")).toBeNull();
    expect(screen.getByText("Aleluia Antigo")).toBeTruthy();
    expect(screen.queryByTestId("updated-alert")).toBeNull();
  });

  it("UC-02: without cache a failure shows the error state", async () => {
    stubApi({ songs: async () => new Response("boom", { status: 500 }) });
    renderScreen();
    expect(await screen.findByTestId("list-error-state")).toBeTruthy();
  });

  it("does not request again while the cache is fresh (30 s)", async () => {
    await replaceSnapshot("chorister:presentations:", [presentationFixture()], Date.now() - 5_000);
    await replaceSnapshot("chorister:songs:", [songFixture({ id: "A", title: "Fresco" })], Date.now() - 5_000);
    stubApi({ songs: async () => jsonResponse({ songs: [] }) });
    renderScreen();

    expect(await screen.findByText("Fresco")).toBeTruthy();
    await new Promise((resolve) => setTimeout(resolve, 50));
    const urls = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.map((c) => String(c[0]));
    expect(urls.some((u) => u.includes("/api/songs"))).toBe(false);
    expect(screen.queryByTestId("refresh-bar")).toBeNull();
  });
});
