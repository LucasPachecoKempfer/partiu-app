import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import { LimiteExcedido, type TipoLimite } from "../seguranca/limite";
import { ErroNoBanco } from "../plano/erro-no-banco";
import { exigirMesmaOrigem } from "../seguranca/origem";
import { exigirUsuario, NaoEncontrado, SemSessao } from "../seguranca/posse";
import { exigirDentroDoLimiteComRegistro } from "../seguranca/registro-de-acesso";
import { clienteSupabase } from "../supabase";

/**
 * O que toda ação devolve. `motivo` diz ao navegador quando não adianta tentar de novo: sem
 * sessão, a tela leva para Entrar (src/repositorio/remoto/repositorio-remoto.ts).
 */
export type Resultado<T> = { ok: true; dados: T } | { ok: false; erro: string; motivo?: "sem_sessao" };

/** O que toda ação recebe depois das conferências: o cliente com a sessão e quem é a pessoa. */
export type ContextoDaAcao = { supabase: SupabaseClient; usuarioId: string };

/**
 * Molde de toda ação de servidor que lê ou grava o plano com conta (etapa 2):
 * origem → sessão → limite de pedidos → validação Zod → posse → banco (com RLS).
 * Erros internos nunca vão para o navegador; a pessoa recebe uma mensagem curta.
 *
 * Uso, num arquivo com "use server" (veja src/servidor/acoes/plano.ts):
 *   export const salvarAtividades = acaoProtegida(listaDeAtividades, "gravacao", async (lista, contexto) => { ... })
 */
export function acaoProtegida<E extends z.ZodType, T>(
  esquema: E,
  limite: TipoLimite,
  executar: (entrada: z.infer<E>, contexto: ContextoDaAcao) => Promise<T>,
) {
  // Opcional para as leituras, que não recebem nada (o esquema delas é z.undefined()).
  return async (entradaBruta?: unknown): Promise<Resultado<T>> => {
    try {
      await exigirMesmaOrigem();
      const supabase = await clienteSupabase();
      const usuarioId = await exigirUsuario(supabase);
      await exigirDentroDoLimiteComRegistro(supabase, limite, usuarioId);

      const entrada = esquema.safeParse(entradaBruta);
      if (!entrada.success) return { ok: false, erro: "Dados inválidos." };

      return { ok: true, dados: await executar(entrada.data, { supabase, usuarioId }) };
    } catch (erro) {
      if (erro instanceof SemSessao) return { ok: false, erro: erro.message, motivo: "sem_sessao" };
      if (erro instanceof LimiteExcedido || erro instanceof NaoEncontrado) return { ok: false, erro: erro.message };
      console.error("Erro em ação de servidor", descreverErro(erro));
      return { ok: false, erro: "Não deu para salvar agora. Tente de novo." };
    }
  };
}

/**
 * O que vai para o registro do servidor: o tipo do erro e, quando o banco recusou, o código do
 * Postgres (como 23514 para uma regra da tabela). Nunca os dados do pedido nem a mensagem inteira.
 */
function descreverErro(erro: unknown): string {
  if (erro instanceof ErroNoBanco) return `${erro.name} ${erro.codigo}`;
  return erro instanceof Error ? erro.name : "desconhecido";
}
