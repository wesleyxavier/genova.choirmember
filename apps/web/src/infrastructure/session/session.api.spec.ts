import { describe, expect, it, vi } from "vitest";
import { fetchSession, parseExpiresAt, postLogout } from "./session.api";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("fetchSession", () => {
  it("returns the snapshot and the expiry of an authenticated session", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValue(json({ authenticated: true, role: "chorister", mode: "chorister", expiresAt: 1_700_000_000_000 }));
    const result = await fetchSession(fetchFn as unknown as typeof fetch);

    expect(result).toEqual({
      status: "authenticated",
      snapshot: { authenticated: true, role: "chorister", mode: "chorister" },
      expiresAt: 1_700_000_000_000,
    });
  });

  it("treats 401 as unauthenticated", async () => {
    const fetchFn = vi.fn().mockResolvedValue(json({}, 401));
    expect(await fetchSession(fetchFn as unknown as typeof fetch)).toEqual({ status: "unauthenticated" });
  });

  it("treats authenticated:false as unauthenticated", async () => {
    const fetchFn = vi.fn().mockResolvedValue(json({ authenticated: false }));
    expect(await fetchSession(fetchFn as unknown as typeof fetch)).toEqual({ status: "unauthenticated" });
  });

  it("reports a network error when fetch rejects", async () => {
    const fetchFn = vi.fn().mockRejectedValue(new TypeError("offline"));
    expect(await fetchSession(fetchFn as unknown as typeof fetch)).toEqual({ status: "network-error" });
  });

  it("reports a network error on a 5xx answer", async () => {
    const fetchFn = vi.fn().mockResolvedValue(json({}, 503));
    expect(await fetchSession(fetchFn as unknown as typeof fetch)).toEqual({ status: "network-error" });
  });
});

describe("parseExpiresAt", () => {
  it("accepts epoch milliseconds and ISO dates", () => {
    expect(parseExpiresAt(1234)).toBe(1234);
    expect(parseExpiresAt("2026-01-01T00:00:00.000Z")).toBe(Date.parse("2026-01-01T00:00:00.000Z"));
    expect(parseExpiresAt("nope")).toBeNull();
    expect(parseExpiresAt(undefined)).toBeNull();
  });
});

describe("postLogout", () => {
  it("posts to /api/auth/logout and accepts 204", async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    await postLogout(fetchFn as unknown as typeof fetch);
    expect(fetchFn).toHaveBeenCalledWith("/api/auth/logout", { method: "POST" });
  });

  it("rejects on a server error", async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response(null, { status: 500 }));
    await expect(postLogout(fetchFn as unknown as typeof fetch)).rejects.toThrow("500");
  });
});
