import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: process.env.DAILYENGLISH_BUILD_STANDALONE === "1" ? "standalone" : undefined,
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
};

export default nextConfig;
