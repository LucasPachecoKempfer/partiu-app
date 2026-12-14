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
 * Checagem central de posse das viagens, antes de mexer nelas ou nas atividades delas: todas
 * precisam ser da pessoa, ou nada passa. Uma consulta só para a lista inteira, por maior que seja,
 * para um pedido com centenas de viagens diferentes não virar centenas de idas ao banco.
 * A RLS no banco confere de novo; as duas camadas existem para um erro numa não abrir dados.
 */
export async function exigirViagensDoUsuario(
  { supabase, usuarioId }: { supabase: SupabaseClient; usuarioId: string },
  viagemIds: readonly string[],
) {
  const semRepetir = [...new Set(viagemIds)];
  const { data, error } = await supabase.from("viagem").select("id").in("id", semRepetir).eq("dono_id", usuarioId);
  if (error || data.length !== semRepetir.length) throw new NaoEncontrado();
}
