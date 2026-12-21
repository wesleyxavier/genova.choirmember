import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import {
  MAX_FILE_BYTES,
  issueDelegationToken,
  normalizeContentType,
  normalizeOperations,
  normalizePathname,
  timingSafeEqualStr,
  verifyDelegationToken,
  verifyRequestSignature,
} from "./signer.js";

const CORS_ALLOW_METHODS = "PUT, GET, HEAD, OPTIONS";
const CORS_ALLOW_HEADERS =
  "content-type, range, x-api-version, x-vercel-blob-store-id, x-vercel-blob-access, authorization";
const CORS_EXPOSE_HEADERS = "Content-Range, Accept-Ranges, Content-Length";

function setCorsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", CORS_ALLOW_METHODS);
  res.setHeader("Access-Control-Allow-Headers", CORS_ALLOW_HEADERS);
  res.setHeader("Access-Control-Expose-Headers", CORS_EXPOSE_HEADERS);
}

function keyHash(pathname) {
  return crypto.createHash("sha256").update(pathname, "utf8").digest("hex");
}

function getObjectPaths(dataDir, pathname) {
  const hash = keyHash(pathname);
  return {
    dataPath: path.join(dataDir, "objects", `${hash}.bin`),
    metaPath: path.join(dataDir, "meta", `${hash}.json`),
  };
}

async function ensureStorageDirs(dataDir) {
  await fsp.mkdir(path.join(dataDir, "objects"), { recursive: true });
  await fsp.mkdir(path.join(dataDir, "meta"), { recursive: true });
}

async function writeFileAtomic(targetPath, data) {
  const dir = path.dirname(targetPath);
  const tmpName = `.tmp-${crypto.randomBytes(8).toString("hex")}`;
  const tmpPath = path.join(dir, tmpName);
  try {
    await fsp.writeFile(tmpPath, data);
    await fsp.rename(tmpPath, targetPath);
  } catch (err) {
    await fsp.rm(tmpPath, { force: true }).catch(() => {});
    throw err;
  }
}

async function readMetadata(dataDir, pathname) {
  const { dataPath, metaPath } = getObjectPaths(dataDir, pathname);
  try {
    const [rawMeta, stat] = await Promise.all([
      fsp.readFile(metaPath, "utf8"),
      fsp.stat(dataPath),
    ]);
    const meta = JSON.parse(rawMeta);
    return { dataPath, metaPath, meta: { ...meta, size: stat.size } };
  } catch (err) {
    if (err && err.code === "ENOENT") {
      return null;
    }
    throw err;
  }
}

function getSearchParams(req) {
  return new URL(req.originalUrl, "http://localhost").searchParams;
}

function extractRawPathnameFromBlobUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    return null;
  }
  const value = rawUrl.trim();
  let candidate = value;

  if (/^https?:\/\//i.test(value)) {
    let parsed;
    try {
      parsed = new URL(value);
    } catch {
      return null;
    }
    const idx = parsed.pathname.indexOf("/blob/");
    if (idx !== -1) {
      candidate = parsed.pathname.slice(idx + "/blob/".length);
    } else {
      candidate = parsed.pathname;
    }
  } else if (value.startsWith("/blob/")) {
    candidate = value.slice("/blob/".length);
  }

  let decoded;
  try {
    decoded = decodeURIComponent(candidate);
  } catch {
    return null;
  }
  return normalizePathname(decoded);
}

function extractBlobPathnameFromRequest(req) {
  const rawPath = new URL(req.originalUrl, "http://localhost").pathname;
  if (!rawPath.startsWith("/blob/")) {
    return null;
  }
  const encoded = rawPath.slice("/blob/".length);
  let decoded;
  try {
    decoded = decodeURIComponent(encoded);
  } catch {
    return null;
  }
  return normalizePathname(decoded);
}

function parseSingleByteRange(rangeHeader, totalSize) {
  if (typeof rangeHeader !== "string" || !rangeHeader.startsWith("bytes=")) {
    return { ok: false };
  }
  const spec = rangeHeader.slice("bytes=".length).trim();
  if (!spec || spec.includes(",")) {
    return { ok: false };
  }
  const match = /^(\d*)-(\d*)$/.exec(spec);
  if (!match) {
    return { ok: false };
  }
  const [, startStr, endStr] = match;
  if (!startStr && !endStr) {
    return { ok: false };
  }

  if (totalSize === 0) {
    return { ok: false };
  }

  if (!startStr) {
    const suffix = Number.parseInt(endStr, 10);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) {
      return { ok: false };
    }
    const length = Math.min(suffix, totalSize);
    return { ok: true, start: totalSize - length, end: totalSize - 1 };
  }

  const start = Number.parseInt(startStr, 10);
  if (!Number.isSafeInteger(start) || start < 0 || start >= totalSize) {
    return { ok: false };
  }

  if (!endStr) {
    return { ok: true, start, end: totalSize - 1 };
  }

  const parsedEnd = Number.parseInt(endStr, 10);
  if (!Number.isSafeInteger(parsedEnd) || parsedEnd < start) {
    return { ok: false };
  }
  const end = Math.min(parsedEnd, totalSize - 1);
  return { ok: true, start, end };
}

function isMimeAllowed(contentType, allowedTypes) {
  if (!allowedTypes || allowedTypes.length === 0) {
    return true;
  }
  if (!contentType) {
    return false;
  }
  return allowedTypes.some((allowed) => {
    if (allowed === "*/*") {
      return true;
    }
    if (allowed.endsWith("/*")) {
      const prefix = allowed.slice(0, -1);
      return contentType.startsWith(prefix);
    }
    return contentType === allowed;
  });
}

function parsePositiveInt(value) {
  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    return null;
  }
  const parsed = Number.parseInt(value, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function readBodyWithLimit(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let done = false;

    const finish = (result) => {
      if (done) return;
      done = true;
      resolve(result);
    };

    const fail = (err) => {
      if (done) return;
      done = true;
      reject(err);
    };

    req.on("data", (chunk) => {
      if (done) return;
      total += chunk.length;
      if (total > maxBytes) {
        req.pause();
        req.resume();
        finish({ tooLarge: true, size: total });
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (done) return;
      finish({ tooLarge: false, buffer: Buffer.concat(chunks, total) });
    });

    req.on("error", fail);
    req.on("aborted", () => {
      if (!done) {
        fail(new Error("Request aborted"));
      }
    });
  });
}

function computeEffectiveValidUntil(delegationValidUntil, searchParams) {
  const queryValidUntilRaw = searchParams.get("vercel-blob-valid-until");
  if (queryValidUntilRaw === null) {
    return delegationValidUntil;
  }
  const queryValidUntil = Number(queryValidUntilRaw);
  if (!Number.isFinite(queryValidUntil)) {
    return null;
  }
  return Math.min(delegationValidUntil, queryValidUntil);
}

/**
 * Create the Express application for the local Vercel Blob emulator.
 */
export function createApp(options = {}) {
  const dataDir =
    options.dataDir ??
    process.env.BLOB_DATA_DIR ??
    path.resolve(process.cwd(), ".blob-data");
  const secret =
    options.secret ??
    process.env.BLOB_EMULATOR_SECRET ??
    "local-blob-emulator-dev-secret";
  const expectedToken =
    options.token ?? process.env.BLOB_EMULATOR_TOKEN ?? "";
  const maxFileBytes = options.maxFileBytes ?? MAX_FILE_BYTES;
  const now = options.now ?? (() => Date.now());
  const getPublicBaseUrl =
    typeof options.publicBaseUrl === "function"
      ? options.publicBaseUrl
      : () =>
          (
            options.publicBaseUrl ??
            process.env.BLOB_PUBLIC_BASE_URL ??
            `http://localhost:${options.port ?? process.env.PORT ?? 4010}`
          ).replace(/\/+$/, "");

  const app = express();
  app.disable("x-powered-by");

  const corsMiddleware = (_req, res, next) => {
    setCorsHeaders(res);
    next();
  };

  function requireBearerAuth(req, res, next) {
    const auth = req.headers.authorization;
    if (typeof auth !== "string" || !auth.startsWith("Bearer ")) {
      res.status(401).json({ error: "Missing or invalid bearer token" });
      return;
    }
    const token = auth.slice("Bearer ".length).trim();
    if (!token) {
      res.status(401).json({ error: "Missing or invalid bearer token" });
      return;
    }
    if (expectedToken && !timingSafeEqualStr(token, expectedToken)) {
      res.status(401).json({ error: "Invalid bearer token" });
      return;
    }
    next();
  }

  function verifySignedRequest(req, res, operation, pathname) {
    const searchParams = getSearchParams(req);
    const delegationToken = searchParams.get("vercel-blob-delegation");
    const signature = searchParams.get("vercel-blob-signature");

    if (!delegationToken || !signature) {
      res.status(403).json({ error: "Missing signature parameters" });
      return null;
    }

    const verified = verifyDelegationToken(secret, delegationToken);
    if (!verified) {
      res.status(403).json({ error: "Invalid delegation token" });
      return null;
    }

    const signatureOk = verifyRequestSignature({
      clientSigningToken: verified.clientSigningToken,
      operation,
      pathname,
      searchParams,
      providedSignature: signature,
    });
    if (!signatureOk) {
      res.status(403).json({ error: "Invalid request signature" });
      return null;
    }

    const { payload } = verified;
    const effectiveValidUntil = computeEffectiveValidUntil(
      payload.validUntil,
      searchParams,
    );
    if (effectiveValidUntil === null || now() > effectiveValidUntil) {
      res.status(403).json({ error: "Signed URL or token has expired" });
      return null;
    }

    if (!payload.operations.includes(operation)) {
      res.status(403).json({ error: `Operation '${operation}' is not permitted` });
      return null;
    }

    if (payload.pathname !== pathname) {
      res.status(403).json({ error: "Pathname does not match delegation scope" });
      return null;
    }

    return { payload, searchParams };
  }

  app.get("/health", (_req, res) => {
    res.status(200).json({ ok: true });
  });

  // CORS preflight endpoints
  app.options("/api/blob/", corsMiddleware, (_req, res) => {
    res.status(200).end();
  });

  app.options(/^\/blob\/(.+)$/, corsMiddleware, (_req, res) => {
    res.status(200).end();
  });

  // Issue stateless signed delegation token
  app.post(
    "/api/blob/signed-token",
    express.json({ limit: "64kb" }),
    requireBearerAuth,
    (req, res) => {
      const body = req.body ?? {};
      const pathname = normalizePathname(body.pathname);
      if (!pathname) {
        res.status(400).json({ error: "Invalid or missing pathname" });
        return;
      }

      const operations = normalizeOperations(body.operations);
      if (!operations) {
        res.status(400).json({ error: "Invalid or missing operations" });
        return;
      }

      if (typeof body.validUntil !== "number" || !Number.isFinite(body.validUntil)) {
        res.status(400).json({ error: "Invalid or missing validUntil" });
        return;
      }

      let maximumSizeInBytes;
      if (body.maximumSizeInBytes !== undefined) {
        if (
          typeof body.maximumSizeInBytes !== "number" ||
          !Number.isFinite(body.maximumSizeInBytes) ||
          body.maximumSizeInBytes <= 0
        ) {
          res.status(400).json({ error: "Invalid maximumSizeInBytes" });
          return;
        }
        maximumSizeInBytes = Math.floor(body.maximumSizeInBytes);
      }

      let allowedContentTypes;
      if (body.allowedContentTypes !== undefined) {
        if (!Array.isArray(body.allowedContentTypes)) {
          res.status(400).json({ error: "Invalid allowedContentTypes" });
          return;
        }
        allowedContentTypes = body.allowedContentTypes
          .filter((item) => typeof item === "string")
          .map((item) => normalizeContentType(item))
          .filter(Boolean);
      }

      const tokens = issueDelegationToken(secret, {
        pathname,
        operations,
        validUntil: body.validUntil,
        maximumSizeInBytes,
        allowedContentTypes,
      });

      res.status(200).json(tokens);
    },
  );

  // Direct signed PUT upload
  app.put("/api/blob/", corsMiddleware, async (req, res, next) => {
    try {
      const searchParams = getSearchParams(req);
      const rawPathname = searchParams.get("pathname");
      const pathname = normalizePathname(rawPathname);
      if (!pathname) {
        res.status(400).json({ error: "Invalid or missing pathname" });
        return;
      }

      const verified = verifySignedRequest(req, res, "put", pathname);
      if (!verified) {
        return;
      }

      const { payload } = verified;
      const contentType = normalizeContentType(req.headers["content-type"]);

      const queryAllowedRaw = searchParams.get("vercel-blob-allowed-content-types");
      const queryAllowed = queryAllowedRaw
        ? queryAllowedRaw
            .split(",")
            .map((item) => normalizeContentType(item))
            .filter(Boolean)
        : undefined;

      if (!isMimeAllowed(contentType, payload.allowedContentTypes)) {
        res.status(415).json({ error: "Unsupported media type" });
        return;
      }
      if (!isMimeAllowed(contentType, queryAllowed)) {
        res.status(415).json({ error: "Unsupported media type" });
        return;
      }

      const limits = [maxFileBytes];
      if (payload.maximumSizeInBytes !== undefined) {
        limits.push(payload.maximumSizeInBytes);
      }
      const queryMaxRaw = searchParams.get("vercel-blob-maximum-size-in-bytes");
      if (queryMaxRaw !== null) {
        const queryMax = parsePositiveInt(queryMaxRaw);
        if (queryMax === null) {
          res.status(400).json({ error: "Invalid vercel-blob-maximum-size-in-bytes" });
          return;
        }
        limits.push(queryMax);
      }
      const maxAllowed = Math.min(...limits);

      const contentLengthHeader = req.headers["content-length"];
      if (typeof contentLengthHeader === "string" && /^\d+$/.test(contentLengthHeader)) {
        const declaredLength = Number.parseInt(contentLengthHeader, 10);
        if (declaredLength > maxAllowed) {
          res.status(413).json({
            error: `Payload exceeds maximum allowed size of ${maxAllowed} bytes`,
          });
          return;
        }
      }

      const result = await readBodyWithLimit(req, maxAllowed);
      if (result.tooLarge) {
        res.status(413).json({
          error: `Payload exceeds maximum allowed size of ${maxAllowed} bytes`,
        });
        return;
      }

      await ensureStorageDirs(dataDir);
      const { dataPath, metaPath } = getObjectPaths(dataDir, pathname);
      const size = result.buffer.length;
      const storedContentType = contentType || "application/octet-stream";
      const metadata = {
        pathname,
        contentType: storedContentType,
        size,
        uploadedAt: new Date(now()).toISOString(),
      };

      await writeFileAtomic(dataPath, result.buffer);
      await writeFileAtomic(metaPath, JSON.stringify(metadata, null, 2));

      const publicBaseUrl = getPublicBaseUrl();
      res.status(200).json({
        url: `${publicBaseUrl}/blob/${encodeURIComponent(pathname)}`,
        pathname,
        contentType: storedContentType,
        size,
      });
    } catch (err) {
      next(err);
    }
  });

  // Server-side stat (Bearer auth)
  app.get("/api/blob", requireBearerAuth, async (req, res, next) => {
    try {
      const rawUrl = getSearchParams(req).get("url");
      const pathname = extractRawPathnameFromBlobUrl(rawUrl);
      if (!pathname) {
        res.status(400).json({ error: "Invalid or missing url parameter" });
        return;
      }

      const record = await readMetadata(dataDir, pathname);
      if (!record) {
        res.status(404).json({ error: "Blob not found" });
        return;
      }

      const publicBaseUrl = getPublicBaseUrl();
      res.status(200).json({
        url: `${publicBaseUrl}/blob/${encodeURIComponent(record.meta.pathname)}`,
        pathname: record.meta.pathname,
        size: record.meta.size,
        contentType: record.meta.contentType,
        uploadedAt: record.meta.uploadedAt,
      });
    } catch (err) {
      next(err);
    }
  });

  // Server-side delete (Bearer auth, idempotent)
  app.post(
    "/api/blob/delete",
    express.json({ limit: "256kb" }),
    requireBearerAuth,
    async (req, res, next) => {
      try {
        const urls = req.body?.urls;
        if (!Array.isArray(urls)) {
          res.status(400).json({ error: "Request body must contain urls array" });
          return;
        }

        const pathnames = [];
        for (const rawUrl of urls) {
          const pathname = extractRawPathnameFromBlobUrl(rawUrl);
          if (!pathname) {
            res.status(400).json({ error: "Invalid blob URL in urls array" });
            return;
          }
          pathnames.push(pathname);
        }

        let deleted = 0;
        for (const pathname of pathnames) {
          const { dataPath, metaPath } = getObjectPaths(dataDir, pathname);
          const existed = await readMetadata(dataDir, pathname);
          await Promise.all([
            fsp.rm(dataPath, { force: true }),
            fsp.rm(metaPath, { force: true }),
          ]);
          if (existed) {
            deleted += 1;
          }
        }

        res.status(200).json({ deleted });
      } catch (err) {
        next(err);
      }
    },
  );

  // Direct signed GET / HEAD download with Range 206 support
  const handleBlobRead = async (req, res, next) => {
    try {
      const pathname = extractBlobPathnameFromRequest(req);
      if (!pathname) {
        res.status(400).json({ error: "Invalid pathname" });
        return;
      }

      const operation = req.method === "HEAD" ? "head" : "get";
      const verified = verifySignedRequest(req, res, operation, pathname);
      if (!verified) {
        return;
      }

      const record = await readMetadata(dataDir, pathname);
      if (!record) {
        res.status(404).json({ error: "Blob not found" });
        return;
      }

      const { dataPath, meta } = record;
      const totalSize = meta.size;

      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Content-Type", meta.contentType);

      if (operation === "head") {
        res.setHeader("Content-Length", String(totalSize));
        res.status(200).end();
        return;
      }

      const rangeHeader = req.headers.range;
      if (rangeHeader !== undefined) {
        const parsed = parseSingleByteRange(rangeHeader, totalSize);
        if (!parsed.ok) {
          res.setHeader("Content-Range", `bytes */${totalSize}`);
          res.status(416).json({ error: "Requested range not satisfiable" });
          return;
        }
        const { start, end } = parsed;
        const length = end - start + 1;
        res.setHeader("Content-Range", `bytes ${start}-${end}/${totalSize}`);
        res.setHeader("Content-Length", String(length));
        res.status(206);
        const stream = fs.createReadStream(dataPath, { start, end });
        stream.on("error", next);
        stream.pipe(res);
        return;
      }

      res.setHeader("Content-Length", String(totalSize));
      res.status(200);
      const stream = fs.createReadStream(dataPath);
      stream.on("error", next);
      stream.pipe(res);
    } catch (err) {
      next(err);
    }
  };

  app.get(/^\/blob\/(.+)$/, corsMiddleware, handleBlobRead);
  app.head(/^\/blob\/(.+)$/, corsMiddleware, handleBlobRead);

  // Error handler
  app.use((err, _req, res, _next) => {
    console.error("[blob-emulator] Unhandled error:", err);
    if (!res.headersSent) {
      res.status(500).json({ error: "Internal server error" });
    }
  });

  return app;
}

export function startServer(options = {}) {
  const port = Number(options.port ?? process.env.PORT ?? 4010);
  const host = options.host ?? process.env.HOST ?? "0.0.0.0";
  const app = createApp({ ...options, port });
  return app.listen(port, host, () => {
    console.log(`[blob-emulator] listening on http://${host}:${port}`);
  });
}

const isEntrypoint =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isEntrypoint) {
  startServer();
}
