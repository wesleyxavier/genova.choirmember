import { describe, expect, it, vi } from "vitest";
import { OPEN_PIN_MODAL_EVENT } from "@/domain/constants/session.constants";
import { UnauthorizedSessionError, raiseUnauthorized } from "./unauthorized";

describe("raiseUnauthorized", () => {
  it("dispatches the open-PIN-modal event and returns an UnauthorizedSessionError", () => {
    const listener = vi.fn();
    window.addEventListener(OPEN_PIN_MODAL_EVENT, listener);
    const err = raiseUnauthorized();
    window.removeEventListener(OPEN_PIN_MODAL_EVENT, listener);

    expect(err).toBeInstanceOf(UnauthorizedSessionError);
    expect(err.name).toBe("UnauthorizedSessionError");
    expect(listener).toHaveBeenCalledTimes(1);
    expect((listener.mock.calls[0][0] as CustomEvent).detail).toEqual({ expired: true });
  });
});
