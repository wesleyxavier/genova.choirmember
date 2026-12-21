import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { removeLegacyCache } from "@/infrastructure/cache/legacy-cache-cleanup";
import { loadRuntimeConfig } from "@/infrastructure/config/runtime-config";
import { App } from "@/presentation/App";
import "@/presentation/styles/globals.css";

async function bootstrap() {
  // The old localStorage cache is replaced by the IndexedDB snapshots.
  removeLegacyCache();

  // The API URL comes from the server at start time, never from the bundle.
  await loadRuntimeConfig();

  const container = document.getElementById("root");
  if (!container) throw new Error("Missing #root element in index.html");

  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>
  );

  if (import.meta.env.PROD) {
    registerSW({ immediate: true });
  }
}

void bootstrap();
