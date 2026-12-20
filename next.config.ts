import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingIncludes: {
    "/*": ["./content/packs/**/*"],
    "/luyen/*": ["./content/packs/**/*"],
    "/api/packs": ["./content/packs/**/*"],
  },
};

export default nextConfig;
