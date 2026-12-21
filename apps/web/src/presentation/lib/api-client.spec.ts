// @vitest-environment node
import { describe, expect, it, vi, afterEach } from "vitest";
import { MAX_PDF_BYTES } from "@/domain/constants/choir.constants";
import { FileLimitError } from "@/domain/errors/domain.error";
import {
  clearDownloadUrlCache,
  fetchSongFileBlob,
  uploadSongFileApi,
} from "./api-client";

afterEach(() => {
  vi.unstubAllGlobals();
  clearDownloadUrlCache();
});

describe("direct Blob upload & download client (UC-01, UC-02)", () => {
  it("rejects PDF above 4.5 MiB before calling the API", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const bigPdf = new Blob([new Uint8Array(MAX_PDF_BYTES + 1)], { type: "application/pdf" });
    await expect(
      uploadSongFileApi({
        songId: "s1",
        content: bigPdf,
        fileName: "big.pdf",
        type: "pdf",
        label: "PDF",
      })
    ).rejects.toBeInstanceOf(FileLimitError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("re-authorizes once when direct PUT receives 403 (expired credential) and confirms with Idempotency-Key", async () => {
    const calls: { url: string; method?: string; headers?: Headers }[] = [];
    let authCount = 0;
    let putCount = 0;
    const directFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, method: init?.method, headers: new Headers(init?.headers) });
      putCount++;
      if (putCount === 1) return new Response("expired", { status: 403 });
      return new Response(JSON.stringify({ url: "https://blob.local/blob/k1" }), { status: 200 });
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        calls.push({ url, method: init?.method, headers: new Headers(init?.headers) });
        if (url.endsWith("/files/authorize")) {
          authCount++;
          return new Response(
            JSON.stringify({
              key: `k${authCount}`,
              uploadUrl: `https://blob.local/api/blob/?pathname=k${authCount}`,
              uploadToken: `tok-${authCount}`,
              headers: { "content-type": "application/pdf" },
              expiresAt: new Date(Date.now() + 60_000).toISOString(),
            })
          );
        }
        if (url.endsWith("/files/confirm")) {
          return new Response(JSON.stringify({ song: { id: "s1", files: [{ id: "f1" }] } }));
        }
        return new Response("unexpected", { status: 500 });
      })
    );

    const pdf = new Blob(["%PDF"], { type: "application/pdf" });
    const song = await uploadSongFileApi(
      { songId: "s1", content: pdf, fileName: "ok.pdf", type: "pdf", label: "PDF" },
      directFetch as unknown as typeof fetch
    );
    expect(song.id).toBe("s1");
    expect(authCount).toBe(2);
    expect(putCount).toBe(2);
    const confirmCall = calls.find((c) => c.url.endsWith("/files/confirm"));
    expect(confirmCall?.headers?.get("idempotency-key")).toBeTruthy();
  });

  it("reuses offline Cache Storage without calling /api/files/{key}/url", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("window", { caches: {} });
    vi.stubGlobal("caches", {
      open: async () => ({
        match: async () => new Response("cached-pdf", { status: 200 }),
      }),
    });

    const blob = await fetchSongFileBlob("cached-key", "chorister");
    expect(await blob.text()).toBe("cached-pdf");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("renews signed download URL once when bucket returns 403", async () => {
    let urlCalls = 0;
    let blobCalls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith("/url")) {
          urlCalls++;
          return new Response(
            JSON.stringify({
              url: `https://blob.local/blob/k1?try=${urlCalls}`,
              expiresAt: new Date(Date.now() + 60_000).toISOString(),
            })
          );
        }
        return new Response("unexpected", { status: 500 });
      })
    );
    const directFetch = vi.fn(async () => {
      blobCalls++;
      if (blobCalls === 1) return new Response("expired", { status: 403 });
      return new Response("fresh-bytes", { status: 200 });
    });

    const blob = await fetchSongFileBlob(
      "k1",
      "chorister",
      directFetch as unknown as typeof fetch
    );
    expect(await blob.text()).toBe("fresh-bytes");
    expect(urlCalls).toBe(2);
    expect(blobCalls).toBe(2);
  });
});
