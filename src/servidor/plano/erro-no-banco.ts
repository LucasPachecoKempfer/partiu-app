import type { PostgrestError } from "@supabase/supabase-js";

/**
 * Uma falha do banco: a regra que barrou (a mensagem das funções do Postgres, como "A data precisa
 * estar dentro da viagem.") e o código do Postgres. Fica só no servidor: a ação de servidor
 * responde à pessoa com uma mensagem curta e registra só o código.
 */
export class ErroNoBanco extends Error {
  readonly codigo: string;

  constructor(erro: PostgrestError) {
    super(erro.message);
    this.name = "ErroNoBanco";
    this.codigo = erro.code;
  }
}
