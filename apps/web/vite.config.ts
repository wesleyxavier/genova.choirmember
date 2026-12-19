import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // The service worker is our own file (Serwist), built with injectManifest.
      strategies: "injectManifest",
      srcDir: "src/infrastructure/pwa",
      filename: "sw.ts",
      injectRegister: false,
      registerType: "autoUpdate",
      // The manifest is the static file in public/manifest.webmanifest.
      manifest: false,
      injectManifest: {
        injectionPoint: "self.__SW_MANIFEST",
        // The shell of the app. The Opus .wasm is only used by the conductor, so it stays out.
        globPatterns: ["**/*.{html,js,css,svg,ttf,otf,woff2,webmanifest}"],
        globIgnores: ["wasm/**"],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
      devOptions: { enabled: false },
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  build: {
    outDir: "dist",
    sourcemap: false,
  },
});
