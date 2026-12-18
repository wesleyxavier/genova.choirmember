// @vitest-environment node
import { NetworkOnly } from "serwist";
import { describe, expect, it } from "vitest";
import { choirRuntimeCaching, respondFromSavedFile } from "./runtime-caching";

type Matcher = (options: { url: URL; sameOrigin: boolean; request: Request }) => boolean;

function findRule(path: string, method = "GET") {
  const url = new URL(path, "https://coral.example");
  const request = new Request(url, { method });
  return choirRuntimeCaching.find((rule) => {
    if (typeof rule.matcher === "function") {
      if (rule.method && rule.method !== method) return false;
      return (rule.matcher as Matcher)({ url, sameOrigin: true, request });
    }
    return false;
  });
}

describe("service worker runtime caching", () => {
  it("serves /api/songs with NetworkOnly", () => {
    expect(findRule("/api/songs")?.handler).toBeInstanceOf(NetworkOnly);
  });

  it("serves /api/auth/session with NetworkOnly", () => {
    expect(findRule("/api/auth/session")?.handler).toBeInstanceOf(NetworkOnly);
  });

  it("sends song files to the saved-file handler, not to NetworkOnly", () => {
    const rule = findRule("/api/files/64b0c0ffee64b0c0ffee64b0");
    expect(rule).toBeDefined();
    expect(rule?.handler).not.toBeInstanceOf(NetworkOnly);
  });

  it("has no rule for pages or RSC payloads", () => {
    expect(findRule("/repertorio")).toBeUndefined();
    expect(findRule("/recados")).toBeUndefined();
  });
});

describe("respondFromSavedFile", () => {
  const saved = () => new Response(new Blob(["0123456789"]), { headers: { "Content-Type": "audio/ogg" } });

  it("returns the whole file without a Range header", async () => {
    const response = await respondFromSavedFile(saved(), null);
    expect(response.status).toBe(200);
  });

  it("answers 206 for a valid range", async () => {
    const response = await respondFromSavedFile(saved(), "bytes=2-4");
    expect(response.status).toBe(206);
    expect(await response.text()).toBe("234");
    expect(response.headers.get("Content-Range")).toBe("bytes 2-4/10");
  });

  it("answers 416 for an unsatisfiable range", async () => {
    const response = await respondFromSavedFile(saved(), "bytes=50-");
    expect(response.status).toBe(416);
  });
});
