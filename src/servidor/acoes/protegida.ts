import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import { LimiteExcedido, type TipoLimite } from "../seguranca/limite";
import { descreverErro, descreverRecusaDaValidacao } from "../seguranca/descrever-erro";
import { exigirMesmaOrigem } from "../seguranca/origem";
import { exigirUsuario, NaoEncontrado, SemSessao } from "../seguranca/posse";
import { exigirDentroDoLimiteComRegistro } from "../seguranca/registro-de-acesso";
import { clienteSupabase } from "../supabase";

/**
 * Por que a ação não deu certo, quando a tela precisa agir diferente: sem sessão, ela leva para
 * Entrar (src/repositorio/remoto/repositorio-remoto.ts); com o limite estourado, mostra o `erro`,
 * que pede para esperar, em vez do "tente de novo" dela.
 */
export type MotivoDaRecusa = "sem_sessao" | "limite";

/** O que toda ação devolve. */
export type Resultado<T> = { ok: true; dados: T } | { ok: false; erro: string; motivo?: MotivoDaRecusa };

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
      if (!entrada.success) {
        console.error("Ação de servidor recusou a entrada", descreverRecusaDaValidacao(entrada.error));
        return { ok: false, erro: "Dados inválidos." };
      }

      return { ok: true, dados: await executar(entrada.data, { supabase, usuarioId }) };
    } catch (erro) {
      if (erro instanceof SemSessao) return { ok: false, erro: erro.message, motivo: "sem_sessao" };
      if (erro instanceof LimiteExcedido) return { ok: false, erro: erro.message, motivo: "limite" };
      if (erro instanceof NaoEncontrado) return { ok: false, erro: erro.message };
      console.error("Erro em ação de servidor", descreverErro(erro));
      return { ok: false, erro: "Não deu para salvar agora. Tente de novo." };
    }
  };
}

