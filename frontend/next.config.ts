import type { NextConfig } from "next";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:3333";

const nextConfig: NextConfig = {
  // Sem o ícone do Next no canto do ecrã durante o desenvolvimento. Os erros continuam a aparecer.
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  // O navegador fala só com o Next, que encaminha para a API. Assim não é preciso CORS.
  rewrites: async () => [{ source: "/api/:caminho*", destination: `${API_URL}/api/:caminho*` }],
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
