import type { NextConfig } from "next";

const backendOrigin =
  process.env.BACKEND_ORIGIN ?? "https://flexfit-rjw3.onrender.com";

const nextConfig: NextConfig = {
  // Move .next cache to local folder to avoid slow filesystem warnings
  // when project is on network drives
  outputFileTracingRoot: process.cwd(),
  ...(process.env.NETLIFY ? {} : { output: "standalone" }),
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${backendOrigin}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
