import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Fotos de tickets (ya comprimidas). Vercel corta en 4,5 MB.
      bodySizeLimit: "4.4mb",
    },
  },
};

export default nextConfig;
