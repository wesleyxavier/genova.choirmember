import crypto from "node:crypto";

export const MAX_FILE_BYTES = 4_718_592; // 4.5 MiB

export const SIGNED_QUERY_KEYS = [
  "vercel-blob-valid-until",
  "vercel-blob-maximum-size-in-bytes",
  "vercel-blob-allowed-content-types",
  "vercel-blob-add-random-suffix",
  "vercel-blob-allow-overwrite",
  "vercel-blob-cache-control-max-age",
  "vercel-blob-if-match",
  "vercel-blob-ttl-days",
  "vercel-blob-callback-url",
  "vercel-blob-callback-token-payload",
];

const SIGNED_QUERY_KEY_SET = new Set(SIGNED_QUERY_KEYS);
const VALID_OPERATIONS = new Set(["put", "get", "head", "delete"]);

/**
 * Constant-time string comparison.
 */
export function timingSafeEqualStr(a, b) {
  if (typeof a !== "string" || typeof b !== "string") {
    return false;
  }
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Normalize and validate a blob pathname, rejecting traversal attempts.
 * Returns null if invalid.
 */
export function normalizePathname(raw) {
  if (typeof raw !== "string") {
    return null;
  }
  if (raw.includes("\0") || raw.includes("\\")) {
    return null;
  }
  const stripped = raw.replace(/^\/+/, "");
  if (!stripped) {
    return null;
  }
  const segments = stripped.split("/");
  for (const segment of segments) {
    if (!segment || segment === "." || segment === "..") {
      return null;
    }
  }
  return segments.join("/");
}

/**
 * Validate allowed operation names and normalize to lowercase.
 */
export function normalizeOperations(operations) {
  if (!Array.isArray(operations) || operations.length === 0) {
    return null;
  }
  const normalized = [];
  for (const op of operations) {
    if (typeof op !== "string") {
      return null;
    }
    const lower = op.toLowerCase();
    if (!VALID_OPERATIONS.has(lower)) {
      return null;
    }
    if (!normalized.includes(lower)) {
      normalized.push(lower);
    }
  }
  return normalized;
}

/**
 * Normalize MIME content-type header value (strip parameters, lowercase).
 */
export function normalizeContentType(headerValue) {
  if (typeof headerValue !== "string") {
    return "";
  }
  return headerValue.split(";", 1)[0].trim().toLowerCase();
}

/**
 * Build canonical HMAC input matching Vercel Blob API v13.
 */
export function buildCanonicalString({ operation, pathname, searchParams }) {
  const lines = [
    `operation=${operation.toLowerCase()}`,
    `pathname=${pathname}`,
  ];

  if (searchParams instanceof URLSearchParams) {
    for (const [key, value] of searchParams.entries()) {
      if (SIGNED_QUERY_KEY_SET.has(key)) {
        lines.push(`${key}=${value}`);
      }
    }
  } else if (searchParams && typeof searchParams === "object") {
    for (const [key, value] of Object.entries(searchParams)) {
      if (SIGNED_QUERY_KEY_SET.has(key) && value !== undefined && value !== null) {
        lines.push(`${key}=${String(value)}`);
      }
    }
  }

  lines.sort();
  return lines.join("\n");
}

/**
 * Compute base64url HMAC-SHA256 signature without padding.
 */
export function signCanonical(clientSigningToken, canonical) {
  return crypto
    .createHmac("sha256", clientSigningToken)
    .update(canonical, "utf8")
    .digest("base64url");
}

function deriveClientSigningToken(secret, delegationToken) {
  return crypto
    .createHmac("sha256", secret)
    .update(`client-signing:${delegationToken}`, "utf8")
    .digest("base64url");
}

/**
 * Issue a stateless HMAC-signed delegation token and deterministic client signing token.
 */
export function issueDelegationToken(secret, payload) {
  const body = {
    pathname: payload.pathname,
    operations: payload.operations,
    validUntil: payload.validUntil,
    ...(payload.maximumSizeInBytes !== undefined
      ? { maximumSizeInBytes: payload.maximumSizeInBytes }
      : {}),
    ...(payload.allowedContentTypes !== undefined
      ? { allowedContentTypes: payload.allowedContentTypes }
      : {}),
  };

  const encoded = Buffer.from(JSON.stringify(body), "utf8").toString("base64url");
  const signature = crypto
    .createHmac("sha256", secret)
    .update(encoded, "utf8")
    .digest("base64url");

  const delegationToken = `${encoded}.${signature}`;
  const clientSigningToken = deriveClientSigningToken(secret, delegationToken);

  return { delegationToken, clientSigningToken };
}

/**
 * Verify a delegation token and reconstruct its client signing token.
 * Returns { payload, clientSigningToken } or null if invalid.
 */
export function verifyDelegationToken(secret, delegationToken) {
  if (typeof delegationToken !== "string" || !delegationToken) {
    return null;
  }
  const parts = delegationToken.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return null;
  }
  const [encoded, signature] = parts;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(encoded, "utf8")
    .digest("base64url");

  if (!timingSafeEqualStr(signature, expected)) {
    return null;
  }

  let parsed;
  try {
    parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    return null;
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    typeof parsed.pathname !== "string" ||
    !Array.isArray(parsed.operations) ||
    typeof parsed.validUntil !== "number" ||
    !Number.isFinite(parsed.validUntil)
  ) {
    return null;
  }

  const normalizedPath = normalizePathname(parsed.pathname);
  const normalizedOps = normalizeOperations(parsed.operations);
  if (!normalizedPath || !normalizedOps) {
    return null;
  }

  const payload = {
    pathname: normalizedPath,
    operations: normalizedOps,
    validUntil: parsed.validUntil,
    ...(typeof parsed.maximumSizeInBytes === "number" &&
    Number.isFinite(parsed.maximumSizeInBytes)
      ? { maximumSizeInBytes: parsed.maximumSizeInBytes }
      : {}),
    ...(Array.isArray(parsed.allowedContentTypes)
      ? {
          allowedContentTypes: parsed.allowedContentTypes
            .filter((item) => typeof item === "string")
            .map((item) => normalizeContentType(item))
            .filter(Boolean),
        }
      : {}),
  };

  return {
    payload,
    clientSigningToken: deriveClientSigningToken(secret, delegationToken),
  };
}

/**
 * Helper to verify a signed request's canonical HMAC signature.
 */
export function verifyRequestSignature({
  clientSigningToken,
  operation,
  pathname,
  searchParams,
  providedSignature,
}) {
  if (typeof providedSignature !== "string" || !providedSignature) {
    return false;
  }
  const canonical = buildCanonicalString({ operation, pathname, searchParams });
  const expected = signCanonical(clientSigningToken, canonical);
  return timingSafeEqualStr(providedSignature, expected);
}

/**
 * Helper to build a signed URL matching Vercel Blob API v13 (useful for clients and tests).
 */
export function presignUrl({
  baseUrl,
  operation,
  pathname,
  delegationToken,
  clientSigningToken,
  query = {},
}) {
  const op = operation.toLowerCase();
  const normalizedPath = normalizePathname(pathname);
  if (!normalizedPath) {
    throw new Error(`Invalid pathname: ${pathname}`);
  }

  const url =
    op === "put"
      ? new URL("/api/blob/", baseUrl)
      : new URL(`/blob/${encodeURIComponent(normalizedPath)}`, baseUrl);

  if (op === "put") {
    url.searchParams.set("pathname", normalizedPath);
  }

  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) {
      url.searchParams.set(key, String(value));
    }
  }

  const canonical = buildCanonicalString({
    operation: op,
    pathname: normalizedPath,
    searchParams: url.searchParams,
  });
  const signature = signCanonical(clientSigningToken, canonical);

  url.searchParams.set("vercel-blob-delegation", delegationToken);
  url.searchParams.set("vercel-blob-signature", signature);
  return url.toString();
}
