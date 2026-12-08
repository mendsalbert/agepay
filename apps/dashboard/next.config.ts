import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@agepay/core"],
  serverExternalPackages: ["@grpc/grpc-js", "@concordium/web-sdk", "@vercel/blob"],
  allowedDevOrigins: ["127.0.0.1"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;