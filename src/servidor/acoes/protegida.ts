import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import { exigirDentroDoLimite, LimiteExcedido, type TipoLimite } from "../seguranca/limite";
import { exigirMesmaOrigem } from "../seguranca/origem";
import { exigirUsuario, NaoEncontrado } from "../seguranca/posse";
import { clienteSupabase } from "../supabase";

export type Resultado<T> = { ok: true; dados: T } | { ok: false; erro: string };

/**
 * Molde de toda ação de servidor que grava dados com conta (etapa 2):
 * origem → sessão → limite de pedidos → validação Zod → posse → banco (com RLS).
 * Erros internos nunca vão para o navegador; a pessoa recebe uma mensagem curta.
 *
 * Uso, num arquivo com "use server":
 *   export const salvarAtividade = acaoProtegida(atividadeEntrada, "gravacao", async (a, ctx) => { ... })
 */
export function acaoProtegida<E extends z.ZodType, T>(
  esquema: E,
  limite: TipoLimite,
  executar: (entrada: z.infer<E>, ctx: { supabase: SupabaseClient; usuarioId: string }) => Promise<T>,
) {
  return async (entradaBruta: unknown): Promise<Resultado<T>> => {
    try {
      await exigirMesmaOrigem();
      const supabase = await clienteSupabase();
      const usuarioId = await exigirUsuario(supabase);
      await exigirDentroDoLimite(limite, usuarioId);

      const entrada = esquema.safeParse(entradaBruta);
      if (!entrada.success) return { ok: false, erro: "Dados inválidos." };

      return { ok: true, dados: await executar(entrada.data, { supabase, usuarioId }) };
    } catch (erro) {
      if (erro instanceof LimiteExcedido || erro instanceof NaoEncontrado) return { ok: false, erro: erro.message };
      console.error("Erro em ação de servidor", erro instanceof Error ? erro.name : "desconhecido");
      return { ok: false, erro: "Não deu para salvar agora. Tente de novo." };
    }
  };
}
