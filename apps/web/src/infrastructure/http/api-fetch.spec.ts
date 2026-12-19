import { describe, expect, it, vi } from "vitest";
import { createApiFetch } from "./api-fetch";
import { IdempotencyKeyRegistry } from "./idempotency";

function setup(responses: Array<Response | Error>, baseUrl = "") {
  const fetchFn = vi.fn(async () => {
    const next = responses.shift();
    if (next instanceof Error) throw next;
    return next ?? new Response("{}", { status: 200 });
  });
  let counter = 0;
  const registry = new IdempotencyKeyRegistry(() => `key-${++counter}`);
  const apiFetch = createApiFetch({
    fetchFn: fetchFn as unknown as typeof fetch,
    getBaseUrl: () => baseUrl,
    registry,
  });
  const headerOf = (call: number) =>
    new Headers((fetchFn.mock.calls[call] as unknown as [string, RequestInit?])[1]?.headers).get("Idempotency-Key");
  return { apiFetch, fetchFn, headerOf };
}

const post = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

describe("apiFetch", () => {
  it("uses the same origin and the default credentials when apiBaseUrl is empty", async () => {
    const { apiFetch, fetchFn } = setup([new Response("{}")]);
    await apiFetch("/api/songs");

    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit | undefined];
    expect(url).toBe("/api/songs");
    expect(init?.credentials).toBeUndefined();
  });

  it("prefixes the path with apiBaseUrl and sends credentials", async () => {
    const { apiFetch, fetchFn } = setup([new Response("{}")], "https://api.example");
    await apiFetch("/api/songs");

    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.example/api/songs");
    expect(init.credentials).toBe("include");
  });

  it("sends an Idempotency-Key on a creation POST", async () => {
    const { apiFetch, headerOf } = setup([new Response("{}")]);
    await apiFetch("/api/songs", post({ title: "A" }));
    expect(headerOf(0)).toBe("key-1");
  });

  it("reuses the same key when the same creation is sent again after a failure", async () => {
    const { apiFetch, headerOf } = setup([new TypeError("offline"), new Response("{}", { status: 201 })]);
    await expect(apiFetch("/api/songs", post({ title: "A" }))).rejects.toThrow("offline");
    await apiFetch("/api/songs", post({ title: "A" }));
    expect(headerOf(0)).toBe(headerOf(1));
  });

  it("reuses the key after a 5xx answer", async () => {
    const { apiFetch, headerOf } = setup([new Response("{}", { status: 503 }), new Response("{}", { status: 201 })]);
    await apiFetch("/api/presentations", post({ name: "P" }));
    await apiFetch("/api/presentations", post({ name: "P" }));
    expect(headerOf(0)).toBe(headerOf(1));
  });

  it("uses a new key for a new creation after the server answered", async () => {
    const { apiFetch, headerOf } = setup([new Response("{}", { status: 201 }), new Response("{}", { status: 201 })]);
    await apiFetch("/api/songs", post({ title: "A" }));
    await apiFetch("/api/songs", post({ title: "A" }));
    expect(headerOf(0)).not.toBe(headerOf(1));
  });

  it("uses different keys for different bodies", async () => {
    const { apiFetch, headerOf } = setup([new TypeError("x"), new TypeError("x")]);
    await apiFetch("/api/songs", post({ title: "A" })).catch(() => undefined);
    await apiFetch("/api/songs", post({ title: "B" })).catch(() => undefined);
    expect(headerOf(0)).not.toBe(headerOf(1));
  });

  it("keeps the key for an upload with the same fileId", async () => {
    const { apiFetch, headerOf } = setup([new TypeError("x"), new Response("{}")]);
    const makeForm = () => {
      const form = new FormData();
      form.append("fileId", "f-1");
      form.append("file", new Blob(["abc"], { type: "application/pdf" }), "a.pdf");
      return form;
    };
    await apiFetch("/api/songs/s1/files", { method: "POST", body: makeForm() }).catch(() => undefined);
    await apiFetch("/api/songs/s1/files", { method: "POST", body: makeForm() });
    expect(headerOf(0)).toBe(headerOf(1));
  });

  it("does not add the header to login, GET or non-creation routes", async () => {
    const { apiFetch, headerOf } = setup([new Response("{}"), new Response("{}"), new Response("{}")]);
    await apiFetch("/api/auth/login", post({ email: "a@b.c" }));
    await apiFetch("/api/songs");
    await apiFetch("/api/choir", post({ name: "C" }));
    expect(headerOf(0)).toBeNull();
    expect(headerOf(1)).toBeNull();
    expect(headerOf(2)).toBeNull();
  });
});
