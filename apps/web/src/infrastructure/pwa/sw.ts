import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { NavigationRoute, Serwist } from "serwist";
import { LEGACY_PAGE_CACHES } from "@/domain/constants/offline.constants";
import { choirRuntimeCaching } from "./runtime-caching";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

interface ActivateEvent extends Event {
  waitUntil(promise: Promise<unknown>): void;
}

declare const self: WorkerGlobalScope & {
  addEventListener(type: "activate", listener: (event: ActivateEvent) => void): void;
};

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: false,
  runtimeCaching: choirRuntimeCaching,
});

// Every page URL opens the SPA shell from the precache, so the app starts offline.
serwist.registerRoute(
  new NavigationRoute(serwist.createHandlerBoundToUrl("/index.html"), {
    denylist: [/^\/api\//, /\/[^/?]+\.[^/]+$/],
  })
);

self.addEventListener("activate", (event) => {
  event.waitUntil(Promise.all(LEGACY_PAGE_CACHES.map((name) => caches.delete(name))));
});

serwist.addEventListeners();
