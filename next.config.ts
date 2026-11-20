import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The PostHog project key is write-only and public by design (the browser SDK
  // must send it with every event). We keep a single server-style variable name,
  // POSTHOG_KEY, and expose it to the browser bundle here at build time.
  env: {
    NEXT_PUBLIC_POSTHOG_KEY: process.env.POSTHOG_KEY ?? "",
  },
  // PostHog reverse proxy: keeps analytics same-origin so ad blockers don't drop it.
  async rewrites() {
    return [
      { source: "/ingest/static/:path*", destination: "https://eu-assets.i.posthog.com/static/:path*" },
      { source: "/ingest/:path*", destination: "https://eu.i.posthog.com/:path*" },
    ];
  },
  skipTrailingSlashRedirect: true,
  allowedDevOrigins: ["192.168.29.196"],
  turbopack: {
    root: "./",
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "tile.openstreetmap.org",
        port: "",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
