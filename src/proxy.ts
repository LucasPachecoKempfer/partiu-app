import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_SEM_CONTA, precisaPassarPorEntrar } from "./servidor/escolha-de-entrada";

/**
 * Roda antes de cada página:
 * - Content-Security-Policy com nonce novo por pedido (contra XSS). Next.js aplica o nonce
 *   nos próprios scripts; nenhum script de fora é permitido.
 * - Com as contas configuradas (etapa 2): renova a sessão do Supabase e manda para Entrar
 *   quem ainda não entrou nem escolheu "Usar sem conta".
 * Os demais cabeçalhos (HSTS etc.) ficam em next.config.ts, para valer também nos arquivos estáticos.
 */
export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = politicaDeConteudo(nonce);

  const cabecalhosPedido = new Headers(request.headers);
  cabecalhosPedido.set("x-nonce", nonce);
  cabecalhosPedido.set("Content-Security-Policy", csp);

  let resposta = NextResponse.next({ request: { headers: cabecalhosPedido } });

  const url = process.env.SUPABASE_URL;
  const chave = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (url && chave) {
    const supabase = createServerClient(url, chave, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(lista, cabecalhosCache) {
          lista.forEach(({ name, value }) => request.cookies.set(name, value));
          resposta = NextResponse.next({ request: { headers: cabecalhosPedido } });
          lista.forEach(({ name, value, options }) => resposta.cookies.set(name, value, options));
          // Resposta que grava cookie de sessão não pode ficar em cache de CDN.
          Object.entries(cabecalhosCache).forEach(([nome, valor]) => resposta.headers.set(nome, valor));
        },
      },
    });
    // Valida o token e renova a sessão se precisar. Não confie em getSession() no servidor.
    const { data } = await supabase.auth.getClaims();

    const visita = {
      caminho: request.nextUrl.pathname,
      temSessao: Boolean(data?.claims),
      escolheuSemConta: request.cookies.has(COOKIE_SEM_CONTA),
    };
    if (precisaPassarPorEntrar(visita)) return redirecionarParaEntrar(request, resposta);
  }

  resposta.headers.set("Content-Security-Policy", csp);
  return resposta;
}

function politicaDeConteudo(nonce: string): string {
  const dev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    // Em dev o Next injeta CSS inline nas próprias ferramentas (painel de erros), sem nonce.
    `style-src 'self' ${dev ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    "img-src 'self' blob: data:",
    "font-src 'self'",
    // O navegador só conversa com o nosso servidor; Supabase e Redis ficam atrás dele.
    `connect-src 'self'${dev ? " ws:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    dev ? "" : "upgrade-insecure-requests",
  ]
    .filter(Boolean)
    .join("; ");
}

/**
 * Leva junto os cookies que o Supabase mexeu (um token vencido apagado, por exemplo).
 * O destino depende dos cookies de quem pediu, então a resposta não pode ficar em cache.
 */
function redirecionarParaEntrar(request: NextRequest, resposta: NextResponse): NextResponse {
  const redirecionamento = NextResponse.redirect(new URL("/entrar", request.url));
  resposta.cookies.getAll().forEach((cookie) => redirecionamento.cookies.set(cookie));
  redirecionamento.headers.set("Cache-Control", "private, no-store");
  return redirecionamento;
}

export const config = {
  matcher: [
    {
      // Ícones do site (src/app) não precisam de sessão nem de CSP.
      source: "/((?!api|_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
