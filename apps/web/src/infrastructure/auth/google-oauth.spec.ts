import { describe, expect, it, vi } from "vitest";
import { buildGoogleStartUrl, GOOGLE_OAUTH_START_PATH, startGoogleOAuth } from "./google-oauth";

describe("google-oauth", () => {
  it("builds the start URL with client_mode, device_id, and safe next path", () => {
    const url = buildGoogleStartUrl(
      "/gerenciar/membros",
      () => "pwa_standalone",
      () => "11111111-1111-4111-8111-111111111111"
    );
    const parsed = new URL(url, "https://coral.example");

    expect(parsed.pathname).toBe(GOOGLE_OAUTH_START_PATH);
    expect(parsed.searchParams.get("client_mode")).toBe("pwa_standalone");
    expect(parsed.searchParams.get("device_id")).toBe("11111111-1111-4111-8111-111111111111");
    expect(parsed.searchParams.get("next")).toBe("/gerenciar/membros");
  });

  it("sanitizes unsafe next paths to /", () => {
    const url = buildGoogleStartUrl(
      "//evil.example/phish",
      () => "web",
      () => "22222222-2222-4222-8222-222222222222"
    );
    const parsed = new URL(url, "https://coral.example");

    expect(parsed.searchParams.get("next")).toBe("/");
  });

  it("delegates navigation to the provided navigate callback", () => {
    const navigate = vi.fn();
    startGoogleOAuth("/biblioteca", navigate);

    expect(navigate).toHaveBeenCalledOnce();
    const target = navigate.mock.calls[0][0] as string;
    const parsed = new URL(target, "https://coral.example");
    expect(parsed.pathname).toBe(GOOGLE_OAUTH_START_PATH);
    expect(parsed.searchParams.get("next")).toBe("/biblioteca");
    expect(parsed.searchParams.get("client_mode")).toBeTruthy();
    expect(parsed.searchParams.get("device_id")).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    );
  });
});
