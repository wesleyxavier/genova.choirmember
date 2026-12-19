import { describe, expect, it, vi } from "vitest";
import { postLogin } from "./login.api";

describe("postLogin (UC-01, UC-04)", () => {
  it("sends client_mode and device_id, and keeps the field name pin", async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response("{}"));

    await postLogin(
      { email: "a@b.c", pin: "secret" },
      fetchFn as unknown as typeof fetch,
      () => "5b8f7c0e-3f5b-4f6a-9d7e-1a2b3c4d5e6f",
      () => "pwa_standalone"
    );

    const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/auth/login");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({
      email: "a@b.c",
      pin: "secret",
      client_mode: "pwa_standalone",
      device_id: "5b8f7c0e-3f5b-4f6a-9d7e-1a2b3c4d5e6f",
    });
  });
});
