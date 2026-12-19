import { describe, expect, it } from "vitest";
import { createActionThrottle } from "./session-worker.client";

describe("createActionThrottle", () => {
  it("lets one action through per window", () => {
    let now = 0;
    const allow = createActionThrottle(30_000, () => now);

    expect(allow()).toBe(true);
    now = 29_999;
    expect(allow()).toBe(false);
    now = 30_000;
    expect(allow()).toBe(true);
  });
});
