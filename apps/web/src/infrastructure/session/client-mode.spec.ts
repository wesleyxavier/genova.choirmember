import { describe, expect, it } from "vitest";
import { detectClientMode } from "./client-mode";

describe("client mode (UC-04)", () => {
  it("maps display-mode standalone to pwa_standalone", () => {
    const matchMedia = (query: string) => ({ matches: query === "(display-mode: standalone)" });
    expect(detectClientMode(matchMedia)).toBe("pwa_standalone");
  });

  it("maps a browser tab to web", () => {
    expect(detectClientMode(() => ({ matches: false }))).toBe("web");
  });

  it("falls back to web when matchMedia is missing or fails", () => {
    expect(detectClientMode(undefined)).toBe("web");
    expect(
      detectClientMode(() => {
        throw new Error("unsupported");
      })
    ).toBe("web");
  });
});
