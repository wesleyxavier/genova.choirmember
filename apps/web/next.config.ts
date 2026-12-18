import withSerwistInit from "@serwist/next";
import type { NextConfig } from "next";

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
});

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // E2E builds into its own directory, so a running `next dev` cannot overwrite it.
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default withSerwist(nextConfig);
