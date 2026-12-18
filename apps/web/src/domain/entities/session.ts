export type SessionAccountRole = "conductor" | "chorister";
export type SessionViewMode = "conductor" | "chorister";

/** How the client declares it runs: a browser tab or an installed PWA. */
export type ClientMode = "web" | "pwa_standalone";

/** What the app knows about the current session. Used only to decide navigation. */
export interface SessionSnapshot {
  authenticated: boolean;
  role: SessionAccountRole | null;
  mode: SessionViewMode | null;
}

export const ANONYMOUS_SESSION: SessionSnapshot = {
  authenticated: false,
  role: null,
  mode: null,
};
