import { beforeEach, describe, expect, it, vi } from "vitest";
import { removeLegacyCache } from "./legacy-cache-cleanup";

beforeEach(() => window.localStorage.clear());

describe("removeLegacyCache (UC-07)", () => {
  it("removes only the keys with the old prefix", () => {
    window.localStorage.setItem("choirmember_v3_cache_choir", "{}");
    window.localStorage.setItem("choirmember_v3_cache_songs", "{}");
    window.localStorage.setItem("choirmember_chorister_profile_v1", "{}");
    window.localStorage.setItem("choirmember_locale", "pt-BR");

    expect(removeLegacyCache()).toBe(2);

    expect(window.localStorage.getItem("choirmember_v3_cache_choir")).toBeNull();
    expect(window.localStorage.getItem("choirmember_v3_cache_songs")).toBeNull();
    expect(window.localStorage.getItem("choirmember_chorister_profile_v1")).toBe("{}");
    expect(window.localStorage.getItem("choirmember_locale")).toBe("pt-BR");
  });

  it("does nothing when there is no old cache", () => {
    expect(removeLegacyCache()).toBe(0);
  });

  it("ignores a storage error", () => {
    const broken = {
      length: 1,
      key: () => {
        throw new Error("blocked");
      },
      removeItem: vi.fn(),
    };
    expect(removeLegacyCache(broken)).toBe(0);
  });

  it("does nothing without storage", () => {
    expect(removeLegacyCache(null)).toBe(0);
  });
});
