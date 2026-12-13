import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PlanoDoNavegador } from "@/esquemas/plano-do-navegador";
import { ErroNoBanco } from "./erro-no-banco";

/**
 * Grava na conta o plano que veio do navegador, com as mesmas ids, numa transação só
 * (função migrar_plano, em supabase/migrations/20261213120000_levar_plano_para_a_conta.sql).
 * Roda com o cliente da sessão: o dono é quem entrou, e a RLS confere cada linha.
 */
export async function migrarPlanoNoBanco(supabase: SupabaseClient, viagens: PlanoDoNavegador): Promise<void> {
  const { error } = await supabase.rpc("migrar_plano", { viagens });
  if (error) throw new ErroNoBanco(error);
}
