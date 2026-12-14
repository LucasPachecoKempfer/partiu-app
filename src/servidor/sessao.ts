import "server-only";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { cache } from "react";
import { contasConfiguradas } from "./ambiente";
import { nomeDaPessoa, primeiroNome } from "./nome-da-pessoa";
import { clienteSupabase } from "./supabase";

/**
 * Quem está com a sessão aberta: a id da conta, o nome e o e-mail como a navbar mostra, e o
 * primeiro nome da saudação do Início, null quando a pessoa não tem nome (aí a navbar mostra o e-mail).
 */
export type UsuarioDaSessao = { id: string; nome: string; email: string; primeiroNome: string | null };

/**
 * A pessoa com sessão neste navegador, ou null. Sem as contas configuradas (variáveis do
 * Supabase ausentes), o Partiu funciona só sem conta e ninguém tem sessão.
 * getClaims confere a assinatura do token; o nome vem do cadastro (Criar conta) ou do Google.
 * Com cache por pedido: o layout e a navbar perguntam no mesmo pedido, e o Supabase responde uma vez.
 */
export const usuarioDaSessao = cache(async (): Promise<UsuarioDaSessao | null> => {
  if (!contasConfiguradas()) return null;
  const supabase = await clienteSupabase();
  const { data, error } = await supabase.auth.getClaims();
  // A página abre sem conta, mas fica no log: sem isso, o Supabase Auth fora do ar passaria despercebido.
  if (error && isAuthRetryableFetchError(error)) console.error("Sessão: o Supabase Auth não respondeu.", error.name);
  const claims = data?.claims;
  if (error || !claims?.sub) return null;

  const email = typeof claims.email === "string" ? claims.email : "";
  const nome = nomeDaPessoa(claims.user_metadata);
  return { id: claims.sub, nome: nome ?? email, email, primeiroNome: nome ? primeiroNome(nome) : null };
});
