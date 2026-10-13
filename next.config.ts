import type { NextConfig } from "next";

const staticExport = process.env.STATIC_EXPORT === "1";
const nextConfig: NextConfig = {
  devIndicators: false,
  ...(staticExport ? { output: "export", images: { unoptimized: true } } : {}),
};

export default nextConfig;
