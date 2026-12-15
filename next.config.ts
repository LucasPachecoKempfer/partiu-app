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
  images: {
    // Qualidades que o otimizador de imagens aceita (o Next 16 exige a lista). 75 é o padrão;
    // 90 é a da foto de fundo da tela Entrar, que ocupa a tela toda.
    qualities: [75, 90],
  },
  // Só no `npm run dev`: o Next atende as ferramentas de desenvolvimento (o código da página,
  // o recarregar sozinho) apenas para páginas abertas em localhost. Para testar no celular,
  // pelo IP do computador na rede de casa (192.168.x.x), a faixa precisa estar aqui.
  // Não muda nada em produção.
  allowedDevOrigins: ["192.168.*.*"],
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
