import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["node:sqlite", "ws"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
