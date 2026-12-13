/**
 * Como os cookies da sessão do Supabase são gravados, no proxy e nas ações de servidor.
 * O pacote @supabase/ssr grava sem HttpOnly e sem Secure, para um cliente no navegador conseguir
 * ler a sessão. O Partiu não tem cliente no navegador (ele só fala com o nosso servidor), então:
 * - HttpOnly: nenhum script da página lê o token, nem um script injetado por XSS;
 * - Secure: em produção o cookie só viaja por HTTPS (em dev o site roda em http://localhost);
 * - SameSite=Lax: outro site não manda o cookie num POST (CSRF).
 * Sem regra de servidor aqui: o proxy também usa este arquivo.
 */
export const OPCOES_DOS_COOKIES_DA_SESSAO = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
} as const;
