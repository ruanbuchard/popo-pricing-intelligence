import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Gera .next/standalone para uma imagem Docker enxuta (ver Dockerfile).
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Importação de planilhas (Fase 12.1): arquivo de até 2 MB, conferido de novo no servidor.
  experimental: {
    serverActions: {
      bodySizeLimit: "3mb",
    },
  },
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
