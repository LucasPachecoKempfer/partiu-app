import "server-only";
import { contasConfiguradas } from "./ambiente";
import { clienteSupabase } from "./supabase";

/** Quem está com a sessão aberta, como a navbar mostra. */
export type UsuarioDaSessao = { nome: string; email: string };

/**
 * A pessoa com sessão neste navegador, ou null. Sem as contas configuradas (variáveis do
 * Supabase ausentes), o Partiu funciona só sem conta e ninguém tem sessão.
 * getClaims confere a assinatura do token; o nome vem do cadastro (Criar conta).
 */
export async function usuarioDaSessao(): Promise<UsuarioDaSessao | null> {
  if (!contasConfiguradas()) return null;
  const supabase = await clienteSupabase();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;

  const email = typeof claims.email === "string" ? claims.email : "";
  const nomeDoCadastro = claims.user_metadata?.nome;
  const nome = typeof nomeDoCadastro === "string" && nomeDoCadastro.trim() ? nomeDoCadastro.trim() : email;
  return { nome, email };
}
