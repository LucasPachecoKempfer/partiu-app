import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { OPCOES_DOS_COOKIES_DA_SESSAO } from "./servidor/cookies-da-sessao";
import {
  COOKIE_SEM_CONTA,
  ENTRAR_COM_SESSAO_ACABADA,
  paraOndeAntesDoPlanejador,
  trouxeCookieDeSessao,
} from "./servidor/escolha-de-entrada";

/** De onde vem o CAPTCHA das telas de conta (o Turnstile, da Cloudflare): o script e a caixinha. */
const ORIGEM_DO_CAPTCHA = "https://challenges.cloudflare.com";

/**
 * Roda antes de cada página:
 * - Content-Security-Policy com nonce novo por pedido (contra XSS). Next.js aplica o nonce
 *   nos próprios scripts; o único script de fora é o do CAPTCHA, quando ele está configurado.
 * - Com as contas configuradas (etapa 2): renova a sessão do Supabase e manda para Entrar
 *   quem ainda não entrou nem escolheu "Usar sem conta", e quem teve a sessão encerrada sem sair.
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
    // Antes do Supabase mexer neles: uma sessão que não renova tem os cookies apagados.
    const trouxeSessao = trouxeCookieDeSessao(request.cookies.getAll().map((cookie) => cookie.name));
    const supabase = createServerClient(url, chave, {
      cookieOptions: OPCOES_DOS_COOKIES_DA_SESSAO,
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

    const temSessao = Boolean(data?.claims);
    const destino = paraOndeAntesDoPlanejador({
      caminho: request.nextUrl.pathname,
      temSessao,
      sessaoAcabou: trouxeSessao && !temSessao,
      escolheuSemConta: request.cookies.has(COOKIE_SEM_CONTA),
    });
    if (destino) return redirecionarParaEntrar(request, resposta, destino);
  }

  resposta.headers.set("Content-Security-Policy", csp);
  return resposta;
}

function politicaDeConteudo(nonce: string): string {
  const dev = process.env.NODE_ENV === "development";
  // Vale em todas as páginas, e não só nas de conta: quem vai do Início para Entrar pela navbar
  // continua com a CSP da primeira página aberta.
  const captcha = process.env.TURNSTILE_SITE_KEY ? ` ${ORIGEM_DO_CAPTCHA}` : "";
  return [
    "default-src 'self'",
    // Com 'strict-dynamic', o que vale é o nonce: o script do CAPTCHA entra porque o nosso código,
    // que tem o nonce, é quem o carrega. A origem dele fica para navegadores antigos.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${captcha}${dev ? " 'unsafe-eval'" : ""}`,
    // A caixinha do CAPTCHA é um iframe da Cloudflare. Nenhum outro site entra em iframe.
    `frame-src 'self'${captcha}`,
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
 * Quando a sessão acabou, esquece também um "Usar sem conta" antigo, de antes de a pessoa entrar.
 */
function redirecionarParaEntrar(request: NextRequest, resposta: NextResponse, destino: string): NextResponse {
  const redirecionamento = NextResponse.redirect(new URL(destino, request.url));
  resposta.cookies.getAll().forEach((cookie) => redirecionamento.cookies.set(cookie));
  if (destino === ENTRAR_COM_SESSAO_ACABADA) redirecionamento.cookies.delete(COOKIE_SEM_CONTA);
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
