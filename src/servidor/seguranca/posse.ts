import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Erro único para "não existe" e "não é seu": quem tenta outro id não descobre se ele existe. */
export class NaoEncontrado extends Error {
  constructor() {
    super("Não encontrado.");
  }
}

/**
 * Id do usuário da sessão, conferido no Supabase Auth (getClaims valida a assinatura do token).
 * O dono de qualquer gravação vem daqui, nunca do corpo do pedido.
 */
export async function exigirUsuario(supabase: SupabaseClient): Promise<string> {
  const { data, error } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (error || !id) throw new NaoEncontrado();
  return id;
}

/**
 * Checagem central de posse de uma viagem, antes de mexer nela ou nas atividades dela.
 * A RLS no banco confere de novo; as duas camadas existem para um erro numa não abrir dados.
 */
export async function exigirViagemDoUsuario(supabase: SupabaseClient, viagemId: string, usuarioId: string) {
  const { data, error } = await supabase
    .from("viagem")
    .select("id")
    .eq("id", viagemId)
    .eq("dono_id", usuarioId)
    .maybeSingle();
  if (error || !data) throw new NaoEncontrado();
}
