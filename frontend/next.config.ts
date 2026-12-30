import type { NextConfig } from "next";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:3333";

/** A política de conteúdo (CSP) muda em cada pedido: está em src/proxy.ts. */
const CABECALHOS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), payment=(), usb=(), microphone=(self)" },
  // Os navegadores só o seguem quando chega por https.
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];

const nextConfig: NextConfig = {
  // Os testes no browser fazem o seu próprio build, sem tocar no do site.
  distDir: process.env.PASTA_BUILD || ".next",
  // Sem o ícone do Next no canto do ecrã durante o desenvolvimento. Os erros continuam a aparecer.
  devIndicators: false,
  poweredByHeader: false,
  // A API põe os seus, mais fechados.
  headers: async () => [{ source: "/((?!api/).*)", headers: CABECALHOS }],
  // Por omissão, o Next corta aos 10 MB o que encaminha. O maior ficheiro do chat é um vídeo de 50 MB, e a API recusa o que passar disso.
  experimental: { proxyClientMaxBodySize: "51mb" },
  cacheComponents: true,
  partialPrefetching: true,
  // Os pedidos passaram para um separador das consultas. O número do pedido segue no endereço.
  redirects: async () => [{ source: "/painel/pedidos", destination: "/painel/consultas?aba=pedidos", permanent: false }],
  // O navegador fala só com o Next, que encaminha para a API. Assim não é preciso CORS.
  // Na Vercel é o vercel.json que o faz: isto fica decidido no build, quando o API_URL ainda não existe.
  rewrites: async () => process.env.VERCEL ? [] : [{ source: "/api/:caminho*", destination: `${API_URL}/api/:caminho*` }],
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
