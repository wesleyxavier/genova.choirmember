import { describe, expect, it } from "vitest";
import { parseByteRange } from "./http-range.service";

describe("parseByteRange", () => {
  it.each([
    ["bytes=0-", { start: 0, end: 999 }],
    ["bytes=0-99", { start: 0, end: 99 }],
    ["bytes=500-", { start: 500, end: 999 }],
    ["bytes=999-999", { start: 999, end: 999 }],
    ["bytes=900-5000", { start: 900, end: 999 }],
    ["bytes=-100", { start: 900, end: 999 }],
    ["bytes=-5000", { start: 0, end: 999 }],
  ])("resolves %s", (header, expected) => {
    expect(parseByteRange(header, 1000)).toEqual(expected);
  });

  it.each(["bytes=1000-", "bytes=1000-1005", "bytes=-0"])("rejects %s as unsatisfiable", (header) => {
    expect(parseByteRange(header, 1000)).toBe("unsatisfiable");
  });

  it.each([null, "", "bytes=", "bytes=-", "bytes=abc-", "bytes=0-1,5-9", "items=0-1", "bytes=9-3"])(
    "ignores %s",
    (header) => {
      expect(parseByteRange(header, 1000)).toBeNull();
    }
  );
});
