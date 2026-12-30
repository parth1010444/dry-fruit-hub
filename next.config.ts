import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep development's hot-reload chunks separate from production build output.
  ...(process.env.NODE_ENV === "development" ? { distDir: ".next-dev" } : {}),
  images: { remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }, { protocol: "https", hostname: "**.public.blob.vercel-storage.com" }] },
};
export default nextConfig;
