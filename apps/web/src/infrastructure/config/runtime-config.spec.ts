import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_CORAL_SLUG,
  getRuntimeConfig,
  getSocialAuthConfig,
  loadRuntimeConfig,
  resetRuntimeConfig,
  resolveApiUrl,
} from "./runtime-config";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

describe("loadRuntimeConfig", () => {
  afterEach(() => resetRuntimeConfig());

  it("uses the same origin when apiBaseUrl is empty", async () => {
    const fetchFn = vi.fn().mockResolvedValue(jsonResponse({ apiBaseUrl: "", defaultCoralSlug: "coral-x" }));
    const config = await loadRuntimeConfig(fetchFn as unknown as typeof fetch, vi.fn());

    expect(config).toEqual({ apiBaseUrl: "", defaultCoralSlug: "coral-x" });
    expect(resolveApiUrl("/api/songs")).toBe("/api/songs");
  });

  it("prefixes API calls with apiBaseUrl and drops the trailing slash", async () => {
    const fetchFn = vi.fn().mockResolvedValue(jsonResponse({ apiBaseUrl: "https://api.example/" }));
    await loadRuntimeConfig(fetchFn as unknown as typeof fetch, vi.fn());

    expect(getRuntimeConfig().apiBaseUrl).toBe("https://api.example");
    expect(resolveApiUrl("/api/songs")).toBe("https://api.example/api/songs");
    expect(getRuntimeConfig().defaultCoralSlug).toBe(DEFAULT_CORAL_SLUG);
  });

  it("falls back to the same origin and warns when the request fails", async () => {
    const warn = vi.fn();
    const fetchFn = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    const config = await loadRuntimeConfig(fetchFn as unknown as typeof fetch, warn);

    expect(config.apiBaseUrl).toBe("");
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0][0]).toContain("/config.json");
  });

  it("falls back to the same origin and warns on a non-2xx answer", async () => {
    const warn = vi.fn();
    const fetchFn = vi.fn().mockResolvedValue(jsonResponse({}, 500));
    const config = await loadRuntimeConfig(fetchFn as unknown as typeof fetch, warn);

    expect(config.apiBaseUrl).toBe("");
    expect(warn).toHaveBeenCalledOnce();
  });

  it("falls back to the same origin and warns when the request times out", async () => {
    vi.useFakeTimers();
    try {
      const warn = vi.fn();
      const fetchFn = vi.fn((_url: string, init?: RequestInit) => {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(init.signal?.reason ?? new Error("aborted"));
          });
        });
      });

      const pending = loadRuntimeConfig(fetchFn as unknown as typeof fetch, warn, 3000);
      await vi.advanceTimersByTimeAsync(3000);
      const config = await pending;

      expect(config.apiBaseUrl).toBe("");
      expect(warn).toHaveBeenCalledOnce();
      expect(warn.mock.calls[0][0]).toContain("timeout");
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps absolute URLs untouched", () => {
    expect(resolveApiUrl("https://other.example/x", "https://api.example")).toBe("https://other.example/x");
  });

  it("parses socialAuth when enabled with endpoint and projectId", async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      jsonResponse({
        apiBaseUrl: "",
        defaultCoralSlug: "coral-x",
        socialAuth: {
          enabled: true,
          endpoint: "https://cloud.appwrite.io/v1",
          projectId: "proj-123",
        },
      })
    );
    const config = await loadRuntimeConfig(fetchFn as unknown as typeof fetch, vi.fn());

    expect(getSocialAuthConfig(config)).toEqual({
      enabled: true,
      endpoint: "https://cloud.appwrite.io/v1",
      projectId: "proj-123",
    });
  });

  it("disables socialAuth when endpoint or projectId is missing", async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      jsonResponse({
        apiBaseUrl: "",
        socialAuth: { enabled: true, endpoint: "", projectId: null },
      })
    );
    const config = await loadRuntimeConfig(fetchFn as unknown as typeof fetch, vi.fn());

    expect(getSocialAuthConfig(config)).toEqual({
      enabled: false,
      endpoint: null,
      projectId: null,
    });
  });
});
