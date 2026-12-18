/** Inclusive byte interval. */
export interface ByteRange {
  start: number;
  end: number;
}

/**
 * Resolves a `Range` header against a resource of `size` bytes.
 * - `null`: no usable range (absent, malformed or multiple ranges); answer with the whole resource.
 * - `"unsatisfiable"`: answer 416.
 */
export function parseByteRange(
  header: string | null,
  size: number
): ByteRange | "unsatisfiable" | null {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if (!match) return null;
  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) return null;

  if (!rawStart) {
    const suffix = Number(rawEnd);
    if (suffix === 0 || size === 0) return "unsatisfiable";
    return { start: Math.max(size - suffix, 0), end: size - 1 };
  }

  const start = Number(rawStart);
  if (rawEnd && Number(rawEnd) < start) return null;
  if (start >= size) return "unsatisfiable";
  return { start, end: rawEnd ? Math.min(Number(rawEnd), size - 1) : size - 1 };
}
