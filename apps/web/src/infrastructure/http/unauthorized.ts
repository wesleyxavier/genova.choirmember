import { OPEN_PIN_MODAL_EVENT } from "@/domain/constants/session.constants";

export class UnauthorizedSessionError extends Error {
  constructor(message = "Session expired") {
    super(message);
    this.name = "UnauthorizedSessionError";
  }
}

/** Asks the app to open the login dialog. */
export function requestPinModal(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_PIN_MODAL_EVENT, { detail: { expired: true } }));
  }
}

/** Opens the login dialog and returns the error to throw. */
export function raiseUnauthorized(): UnauthorizedSessionError {
  requestPinModal();
  return new UnauthorizedSessionError();
}
