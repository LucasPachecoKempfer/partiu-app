import type { NextConfig } from "next";

/** Cabeçalhos de segurança para todas as respostas, inclusive arquivos estáticos. A CSP fica em src/proxy.ts. */
const cabecalhosSeguranca = [
  // HTTPS obrigatório por 2 anos, inclusive subdomínios.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // O microfone fica liberado só para o próprio site (botão Falar, etapa 5).
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Imagem enxuta para o Docker local e o CI. A Vercel ignora e usa o próprio build.
  output: "standalone",
  experimental: {
    serverActions: {
      // Limite de tamanho do corpo das ações de servidor (proteção contra DoS).
      bodySizeLimit: "1mb",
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
  async headers() {
    return [{ source: "/:path*", headers: cabecalhosSeguranca }];
  },
};

export default nextConfig;
