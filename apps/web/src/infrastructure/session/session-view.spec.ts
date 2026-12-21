import { afterEach, describe, expect, it } from "vitest";
import { writeSessionSnapshot } from "./session-snapshot.storage";
import { getCurrentView } from "./session-view";

afterEach(() => {
  writeSessionSnapshot({ authenticated: false, role: null, mode: null });
});

describe("getCurrentView", () => {
  it("is conductor for a conductor account in conductor mode", () => {
    writeSessionSnapshot({ authenticated: true, role: "conductor", mode: "conductor" });
    expect(getCurrentView()).toBe("conductor");
  });

  it("is chorister when the conductor switches to chorister mode", () => {
    writeSessionSnapshot({ authenticated: true, role: "conductor", mode: "chorister" });
    expect(getCurrentView()).toBe("chorister");
  });

  it("is chorister for a chorister account", () => {
    writeSessionSnapshot({ authenticated: true, role: "chorister", mode: "chorister" });
    expect(getCurrentView()).toBe("chorister");
  });

  it("is chorister without a session", () => {
    expect(getCurrentView()).toBe("chorister");
  });
});
