import type { NextConfig } from "next";

// Fully static site: `npm run build` writes plain HTML/CSS/JS to ./out, no server needed.
// (Cache Components / Partial Prefetching are not supported with static export.)
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath: basePath || undefined,
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
