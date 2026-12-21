import assert from "node:assert/strict";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { createApp } from "./server.js";
import { MAX_FILE_BYTES, presignUrl } from "./signer.js";

const AUTH_HEADER = { Authorization: "Bearer local-dev-token" };

async function startTestServer(extraOptions = {}) {
  const dataDir = await fsp.mkdtemp(path.join(os.tmpdir(), "blob-emulator-test-"));
  let baseUrl = "";
  const app = createApp({
    dataDir,
    secret: "test-secret-for-unit-tests",
    publicBaseUrl: () => baseUrl,
    ...extraOptions,
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;

  return {
    dataDir,
    baseUrl,
    server,
    async close() {
      await new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
      await fsp.rm(dataDir, { recursive: true, force: true });
    },
  };
}

async function issueToken(baseUrl, body, headers = AUTH_HEADER) {
  const response = await fetch(`${baseUrl}/api/blob/signed-token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    body: JSON.stringify(body),
  });
  return response;
}

describe("blob-emulator", () => {
  let ctx;

  beforeEach(async () => {
    ctx = await startTestServer();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it("responds ok on /health", async () => {
    const res = await fetch(`${ctx.baseUrl}/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
  });

  it("responds to CORS preflight on /api/blob/ and /blob/*", async () => {
    for (const target of ["/api/blob/", "/blob/songs%2F1%2Fscore.pdf"]) {
      const res = await fetch(`${ctx.baseUrl}${target}`, { method: "OPTIONS" });
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("access-control-allow-origin"), "*");
      assert.match(res.headers.get("access-control-allow-methods") ?? "", /PUT/);
      assert.match(res.headers.get("access-control-allow-methods") ?? "", /GET/);
      assert.match(res.headers.get("access-control-allow-methods") ?? "", /HEAD/);
      assert.match(
        res.headers.get("access-control-expose-headers") ?? "",
        /Content-Range/i,
      );
    }
  });

  it("enforces BLOB_EMULATOR_TOKEN when configured", async () => {
    const locked = await startTestServer({ token: "expected-secret" });
    try {
      const validUntil = Date.now() + 60_000;
      const missing = await issueToken(
        locked.baseUrl,
        { pathname: "a.pdf", operations: ["put"], validUntil },
        {},
      );
      assert.equal(missing.status, 401);

      const wrong = await issueToken(
        locked.baseUrl,
        { pathname: "a.pdf", operations: ["put"], validUntil },
        { Authorization: "Bearer wrong" },
      );
      assert.equal(wrong.status, 401);

      const ok = await issueToken(
        locked.baseUrl,
        { pathname: "a.pdf", operations: ["put"], validUntil },
        { Authorization: "Bearer expected-secret" },
      );
      assert.equal(ok.status, 200);
    } finally {
      await locked.close();
    }
  });

  it("uploads a valid object to disk and supports stat, HEAD, GET, and Range 206", async () => {
    const pathname = "songs/abc/score.pdf";
    const payload = Buffer.from(
      Array.from({ length: 1000 }, (_, i) => i % 256),
    );
    const validUntil = Date.now() + 60_000;

    const tokenRes = await issueToken(ctx.baseUrl, {
      pathname,
      operations: ["put", "get", "head"],
      validUntil,
      maximumSizeInBytes: MAX_FILE_BYTES,
      allowedContentTypes: ["application/pdf"],
    });
    assert.equal(tokenRes.status, 200);
    const { delegationToken, clientSigningToken } = await tokenRes.json();

    const putUrl = presignUrl({
      baseUrl: ctx.baseUrl,
      operation: "put",
      pathname,
      delegationToken,
      clientSigningToken,
      query: {
        "vercel-blob-valid-until": validUntil,
        "vercel-blob-maximum-size-in-bytes": MAX_FILE_BYTES,
        "vercel-blob-allowed-content-types": "application/pdf",
      },
    });

    const putRes = await fetch(putUrl, {
      method: "PUT",
      headers: { "Content-Type": "application/pdf" },
      body: payload,
    });
    assert.equal(putRes.status, 200);
    const putJson = await putRes.json();
    assert.equal(putJson.pathname, pathname);
    assert.equal(putJson.contentType, "application/pdf");
    assert.equal(putJson.size, 1000);
    assert.equal(
      putJson.url,
      `${ctx.baseUrl}/blob/${encodeURIComponent(pathname)}`,
    );

    // Server stat by encoded blob URL
    const statRes = await fetch(
      `${ctx.baseUrl}/api/blob?url=${encodeURIComponent(putJson.url)}`,
      { headers: AUTH_HEADER },
    );
    assert.equal(statRes.status, 200);
    const statJson = await statRes.json();
    assert.equal(statJson.pathname, pathname);
    assert.equal(statJson.size, 1000);
    assert.equal(statJson.contentType, "application/pdf");
    assert.ok(statJson.uploadedAt);

    // Signed HEAD
    const headUrl = presignUrl({
      baseUrl: ctx.baseUrl,
      operation: "head",
      pathname,
      delegationToken,
      clientSigningToken,
      query: { "vercel-blob-valid-until": validUntil },
    });
    const headRes = await fetch(headUrl, { method: "HEAD" });
    assert.equal(headRes.status, 200);
    assert.equal(headRes.headers.get("content-length"), "1000");
    assert.equal(headRes.headers.get("accept-ranges"), "bytes");

    // Signed GET with full content
    const getUrl = presignUrl({
      baseUrl: ctx.baseUrl,
      operation: "get",
      pathname,
      delegationToken,
      clientSigningToken,
      query: { "vercel-blob-valid-until": validUntil },
    });
    const getRes = await fetch(getUrl);
    assert.equal(getRes.status, 200);
    assert.deepEqual(Buffer.from(await getRes.arrayBuffer()), payload);

    // Range: bytes=0-99
    const r1 = await fetch(getUrl, { headers: { Range: "bytes=0-99" } });
    assert.equal(r1.status, 206);
    assert.equal(r1.headers.get("content-range"), "bytes 0-99/1000");
    assert.equal(r1.headers.get("content-length"), "100");
    assert.deepEqual(Buffer.from(await r1.arrayBuffer()), payload.subarray(0, 100));

    // Range: bytes=900-
    const r2 = await fetch(getUrl, { headers: { Range: "bytes=900-" } });
    assert.equal(r2.status, 206);
    assert.equal(r2.headers.get("content-range"), "bytes 900-999/1000");
    assert.deepEqual(Buffer.from(await r2.arrayBuffer()), payload.subarray(900));

    // Range: bytes=-50
    const r3 = await fetch(getUrl, { headers: { Range: "bytes=-50" } });
    assert.equal(r3.status, 206);
    assert.equal(r3.headers.get("content-range"), "bytes 950-999/1000");
    assert.deepEqual(Buffer.from(await r3.arrayBuffer()), payload.subarray(950));

    // Unsatisfiable range -> 416
    const r4 = await fetch(getUrl, { headers: { Range: "bytes=1500-2000" } });
    assert.equal(r4.status, 416);
    assert.equal(r4.headers.get("content-range"), "bytes */1000");
  });

  it("rejects expired delegation token on PUT and GET with 403", async () => {
    const pathname = "songs/expired/audio.m4a";
    const validUntil = Date.now() - 1000;

    const tokenRes = await issueToken(ctx.baseUrl, {
      pathname,
      operations: ["put", "get"],
      validUntil,
      maximumSizeInBytes: MAX_FILE_BYTES,
      allowedContentTypes: ["audio/mp4"],
    });
    const { delegationToken, clientSigningToken } = await tokenRes.json();

    const putUrl = presignUrl({
      baseUrl: ctx.baseUrl,
      operation: "put",
      pathname,
      delegationToken,
      clientSigningToken,
      query: { "vercel-blob-valid-until": validUntil },
    });
    const putRes = await fetch(putUrl, {
      method: "PUT",
      headers: { "Content-Type": "audio/mp4" },
      body: Buffer.from("abc"),
    });
    assert.equal(putRes.status, 403);

    const getUrl = presignUrl({
      baseUrl: ctx.baseUrl,
      operation: "get",
      pathname,
      delegationToken,
      clientSigningToken,
      query: { "vercel-blob-valid-until": validUntil },
    });
    const getRes = await fetch(getUrl);
    assert.equal(getRes.status, 403);
  });

  it("rejects mismatched pathname scope and wrong operation with 403", async () => {
    const validUntil = Date.now() + 60_000;
    const tokenRes = await issueToken(ctx.baseUrl, {
      pathname: "songs/one/file.pdf",
      operations: ["put"],
      validUntil,
      maximumSizeInBytes: MAX_FILE_BYTES,
      allowedContentTypes: ["application/pdf"],
    });
    const { delegationToken, clientSigningToken } = await tokenRes.json();

    const wrongPathUrl = presignUrl({
      baseUrl: ctx.baseUrl,
      operation: "put",
      pathname: "songs/two/file.pdf",
      delegationToken,
      clientSigningToken,
      query: { "vercel-blob-valid-until": validUntil },
    });
    const wrongPathRes = await fetch(wrongPathUrl, {
      method: "PUT",
      headers: { "Content-Type": "application/pdf" },
      body: Buffer.from("pdf"),
    });
    assert.equal(wrongPathRes.status, 403);

    const wrongOpUrl = presignUrl({
      baseUrl: ctx.baseUrl,
      operation: "get",
      pathname: "songs/one/file.pdf",
      delegationToken,
      clientSigningToken,
      query: { "vercel-blob-valid-until": validUntil },
    });
    const wrongOpRes = await fetch(wrongOpUrl);
    assert.equal(wrongOpRes.status, 403);
  });

  it("rejects mismatched MIME type with 415", async () => {
    const pathname = "songs/mime/file.pdf";
    const validUntil = Date.now() + 60_000;
    const tokenRes = await issueToken(ctx.baseUrl, {
      pathname,
      operations: ["put"],
      validUntil,
      maximumSizeInBytes: MAX_FILE_BYTES,
      allowedContentTypes: ["application/pdf"],
    });
    const { delegationToken, clientSigningToken } = await tokenRes.json();

    const putUrl = presignUrl({
      baseUrl: ctx.baseUrl,
      operation: "put",
      pathname,
      delegationToken,
      clientSigningToken,
      query: {
        "vercel-blob-valid-until": validUntil,
        "vercel-blob-allowed-content-types": "application/pdf",
      },
    });
    const putRes = await fetch(putUrl, {
      method: "PUT",
      headers: { "Content-Type": "image/png" },
      body: Buffer.from("not-a-pdf"),
    });
    assert.equal(putRes.status, 415);
  });

  it("rejects payloads above 4.5 MiB and above delegation maximumSizeInBytes with 413", async () => {
    const pathname = "songs/large/file.pdf";
    const validUntil = Date.now() + 60_000;
    const tokenRes = await issueToken(ctx.baseUrl, {
      pathname,
      operations: ["put"],
      validUntil,
      maximumSizeInBytes: MAX_FILE_BYTES + 1024, // cap still enforced at 4.5 MiB
      allowedContentTypes: ["application/pdf"],
    });
    const { delegationToken, clientSigningToken } = await tokenRes.json();

    const putUrl = presignUrl({
      baseUrl: ctx.baseUrl,
      operation: "put",
      pathname,
      delegationToken,
      clientSigningToken,
      query: {
        "vercel-blob-valid-until": validUntil,
        "vercel-blob-maximum-size-in-bytes": MAX_FILE_BYTES + 1024,
      },
    });
    const oversized = Buffer.alloc(MAX_FILE_BYTES + 1, 0x41);
    const putRes = await fetch(putUrl, {
      method: "PUT",
      headers: { "Content-Type": "application/pdf" },
      body: oversized,
    });
    assert.equal(putRes.status, 413);

    // Also enforce smaller delegation limit
    const smallTokenRes = await issueToken(ctx.baseUrl, {
      pathname: "songs/small/file.pdf",
      operations: ["put"],
      validUntil,
      maximumSizeInBytes: 10,
      allowedContentTypes: ["application/pdf"],
    });
    const smallTokens = await smallTokenRes.json();
    const smallPutUrl = presignUrl({
      baseUrl: ctx.baseUrl,
      operation: "put",
      pathname: "songs/small/file.pdf",
      delegationToken: smallTokens.delegationToken,
      clientSigningToken: smallTokens.clientSigningToken,
      query: {
        "vercel-blob-valid-until": validUntil,
        "vercel-blob-maximum-size-in-bytes": 10,
      },
    });
    const smallRes = await fetch(smallPutUrl, {
      method: "PUT",
      headers: { "Content-Type": "application/pdf" },
      body: Buffer.alloc(11, 0x42),
    });
    assert.equal(smallRes.status, 413);
  });

  it("rejects unsigned GET requests with 403 and returns 404 for missing objects", async () => {
    const unsigned = await fetch(`${ctx.baseUrl}/blob/songs%2Fmissing.pdf`);
    assert.equal(unsigned.status, 403);

    const validUntil = Date.now() + 60_000;
    const tokenRes = await issueToken(ctx.baseUrl, {
      pathname: "songs/missing.pdf",
      operations: ["get"],
      validUntil,
    });
    const { delegationToken, clientSigningToken } = await tokenRes.json();
    const getUrl = presignUrl({
      baseUrl: ctx.baseUrl,
      operation: "get",
      pathname: "songs/missing.pdf",
      delegationToken,
      clientSigningToken,
      query: { "vercel-blob-valid-until": validUntil },
    });
    const missingGet = await fetch(getUrl);
    assert.equal(missingGet.status, 404);

    const missingStat = await fetch(
      `${ctx.baseUrl}/api/blob?url=${encodeURIComponent("songs/missing.pdf")}`,
      { headers: AUTH_HEADER },
    );
    assert.equal(missingStat.status, 404);
  });

  it("rejects path traversal attempts", async () => {
    const validUntil = Date.now() + 60_000;
    const tokenRes = await issueToken(ctx.baseUrl, {
      pathname: "../etc/passwd",
      operations: ["put"],
      validUntil,
    });
    assert.equal(tokenRes.status, 400);
  });

  it("deletes objects idempotently", async () => {
    const pathname = "songs/del/score.pdf";
    const validUntil = Date.now() + 60_000;
    const tokenRes = await issueToken(ctx.baseUrl, {
      pathname,
      operations: ["put", "get"],
      validUntil,
      allowedContentTypes: ["application/pdf"],
    });
    const { delegationToken, clientSigningToken } = await tokenRes.json();
    const putUrl = presignUrl({
      baseUrl: ctx.baseUrl,
      operation: "put",
      pathname,
      delegationToken,
      clientSigningToken,
      query: { "vercel-blob-valid-until": validUntil },
    });
    const putRes = await fetch(putUrl, {
      method: "PUT",
      headers: { "Content-Type": "application/pdf" },
      body: Buffer.from("delete-me"),
    });
    const { url } = await putRes.json();

    const del1 = await fetch(`${ctx.baseUrl}/api/blob/delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...AUTH_HEADER },
      body: JSON.stringify({ urls: [url, `${ctx.baseUrl}/blob/nonexistent`] }),
    });
    assert.equal(del1.status, 200);
    assert.deepEqual(await del1.json(), { deleted: 1 });

    // Second delete succeeds idempotently
    const del2 = await fetch(`${ctx.baseUrl}/api/blob/delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...AUTH_HEADER },
      body: JSON.stringify({ urls: [url] }),
    });
    assert.equal(del2.status, 200);
    assert.deepEqual(await del2.json(), { deleted: 0 });
  });

  it("keeps delegation tokens valid across server restarts (stateless)", async () => {
    const dataDir = await fsp.mkdtemp(path.join(os.tmpdir(), "blob-stateless-"));
    const sharedSecret = "persistent-emulator-secret";

    let baseUrlA = "";
    const appA = createApp({
      dataDir,
      secret: sharedSecret,
      publicBaseUrl: () => baseUrlA,
    });
    const serverA = await new Promise((resolve) => {
      const s = appA.listen(0, "127.0.0.1", () => resolve(s));
    });
    baseUrlA = `http://127.0.0.1:${serverA.address().port}`;

    const pathname = "songs/restart/score.pdf";
    const validUntil = Date.now() + 60_000;
    const tokenRes = await issueToken(baseUrlA, {
      pathname,
      operations: ["put", "get"],
      validUntil,
      allowedContentTypes: ["application/pdf"],
    });
    const { delegationToken, clientSigningToken } = await tokenRes.json();

    await new Promise((resolve) => serverA.close(resolve));

    // Start fresh instance with same dataDir and secret
    let baseUrlB = "";
    const appB = createApp({
      dataDir,
      secret: sharedSecret,
      publicBaseUrl: () => baseUrlB,
    });
    const serverB = await new Promise((resolve) => {
      const s = appB.listen(0, "127.0.0.1", () => resolve(s));
    });
    baseUrlB = `http://127.0.0.1:${serverB.address().port}`;

    try {
      const putUrl = presignUrl({
        baseUrl: baseUrlB,
        operation: "put",
        pathname,
        delegationToken,
        clientSigningToken,
        query: { "vercel-blob-valid-until": validUntil },
      });
      const putRes = await fetch(putUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/pdf" },
        body: Buffer.from("survived-restart"),
      });
      assert.equal(putRes.status, 200);

      const getUrl = presignUrl({
        baseUrl: baseUrlB,
        operation: "get",
        pathname,
        delegationToken,
        clientSigningToken,
        query: { "vercel-blob-valid-until": validUntil },
      });
      const getRes = await fetch(getUrl);
      assert.equal(getRes.status, 200);
      assert.equal(await getRes.text(), "survived-restart");
    } finally {
      await new Promise((resolve) => serverB.close(resolve));
      await fsp.rm(dataDir, { recursive: true, force: true });
    }
  });
});
