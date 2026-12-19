import { describe, expect, it, vi } from "vitest";
import { SESSION_PENDING_LOGOUT_AFTER_MS } from "@/domain/constants/session.constants";
import { InMemorySessionStateStore } from "../session/session-state.store";
import type { SessionFetchResult } from "../session/session.api";
import { createSessionWatcher } from "./session.worker";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

const authenticated = (expiresAt: number | null = null): SessionFetchResult => ({
  status: "authenticated",
  snapshot: { authenticated: true, role: "conductor", mode: "conductor" },
  expiresAt,
});

function setup(clientMode: "web" | "pwa_standalone" = "web") {
  const clock = { now: 1_000_000 };
  const store = new InMemorySessionStateStore();
  let next: SessionFetchResult = authenticated();
  const validate = vi.fn(async () => next);
  const watcher = createSessionWatcher({ validate, store, now: () => clock.now });
  return {
    clock,
    store,
    validate,
    watcher,
    respondWith: (result: SessionFetchResult) => {
      next = result;
    },
    init: () => watcher.handle({ type: "init", clientMode, apiBaseUrl: "" }),
  };
}

describe("session worker (UC-03, UC-04)", () => {
  it("validates the session on a user action and answers ok", async () => {
    const t = setup();
    await t.init();

    const response = await t.watcher.handle({ type: "userAction" });

    expect(t.validate).toHaveBeenCalledOnce();
    expect(response).toEqual({ type: "ok", expiresAt: null });
  });

  it("answers sessionExpired when the API says 401", async () => {
    const t = setup();
    await t.init();
    t.respondWith({ status: "unauthenticated" });

    expect(await t.watcher.handle({ type: "userAction" })).toEqual({ type: "sessionExpired" });
  });

  it("answers renewed when the API reports a later expiresAt", async () => {
    const t = setup("pwa_standalone");
    await t.init();
    t.respondWith(authenticated(1_000));
    expect(await t.watcher.handle({ type: "userAction" })).toEqual({ type: "ok", expiresAt: 1_000 });

    t.respondWith(authenticated(5_000));
    expect(await t.watcher.handle({ type: "userAction" })).toEqual({ type: "renewed", expiresAt: 5_000 });
  });

  it("answers ok when expiresAt does not change", async () => {
    const t = setup("pwa_standalone");
    await t.init();
    t.respondWith(authenticated(1_000));
    await t.watcher.handle({ type: "userAction" });

    expect(await t.watcher.handle({ type: "userAction" })).toEqual({ type: "ok", expiresAt: 1_000 });
  });

  it("does not log out after a network failure of 30 minutes", async () => {
    const t = setup();
    await t.init();
    t.respondWith({ status: "network-error" });
    t.clock.now += 30 * MINUTE;

    const response = await t.watcher.handle({ type: "userAction" });

    expect(response).toEqual({ type: "networkError" });
    expect(await t.store.isPendingLogout()).toBe(false);
  });

  it("marks pendingLogout after more than 2 hours without a successful validation", async () => {
    const t = setup();
    await t.init();
    t.respondWith({ status: "network-error" });
    t.clock.now += SESSION_PENDING_LOGOUT_AFTER_MS + MINUTE;

    const response = await t.watcher.handle({ type: "userAction" });

    expect(response).toEqual({ type: "pendingLogout" });
    expect(await t.store.isPendingLogout()).toBe(true);
  });

  it("counts the 2 hours from the last successful validation", async () => {
    const t = setup();
    await t.init();
    t.clock.now += 3 * HOUR;
    await t.watcher.handle({ type: "userAction" }); // succeeds and moves the reference
    t.respondWith({ status: "network-error" });
    t.clock.now += 30 * MINUTE;

    expect(await t.watcher.handle({ type: "userAction" })).toEqual({ type: "networkError" });
  });

  it("does not lock the installed PWA, even after many hours offline", async () => {
    const t = setup("pwa_standalone");
    await t.init();
    t.respondWith({ status: "network-error" });
    t.clock.now += 10 * HOUR;

    expect(await t.watcher.handle({ type: "userAction" })).toEqual({ type: "networkError" });
    expect(await t.store.isPendingLogout()).toBe(false);
  });

  it("reports a stored pendingLogout when the worker starts", async () => {
    const t = setup();
    await t.store.setPendingLogout(true);

    expect(await t.init()).toEqual({ type: "pendingLogout" });
  });

  it("clears pendingLogout when the API answers 401", async () => {
    const t = setup();
    await t.init();
    await t.store.setPendingLogout(true);
    t.respondWith({ status: "unauthenticated" });

    await t.watcher.handle({ type: "userAction" });

    expect(await t.store.isPendingLogout()).toBe(false);
  });
});
