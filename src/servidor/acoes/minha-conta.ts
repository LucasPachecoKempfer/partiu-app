"use server";

import { z } from "zod";
import { confirmacaoParaApagar } from "@/esquemas/conta";
import { lerDadosDaConta } from "../dados-da-conta";
import { ErroNoBanco } from "../plano/erro-no-banco";
import { registrarAcesso } from "../seguranca/registro-de-acesso";
import { acaoProtegida } from "./protegida";

/**
 * Perfil e conta (tela 14): baixar os dados e apagar a conta (LGPD). Passam por acaoProtegida
 * (origem, sessão, limite de pedidos, Zod), e a pessoa é sempre a da sessão.
 */

/** Tudo o que o Partiu guarda da pessoa, para o navegador montar o arquivo. */
export const baixarMeusDados = acaoProtegida(z.undefined(), "leitura", (_entrada, { supabase }) =>
  lerDadosDaConta(supabase),
);

export type ResultadoDeApagar = "apagada" | "email_nao_confere";

/**
 * Apaga a conta com o plano inteiro, depois de conferir que o e-mail digitado é o da sessão, e
 * fecha a sessão neste navegador. Quem apaga é a função apagar_minha_conta do Postgres, que só
 * alcança a pessoa da sessão (supabase/migrations/20261213200000_apagar_a_conta.sql).
 */
export const apagarConta = acaoProtegida(
  confirmacaoParaApagar,
  "gravacao",
  async ({ email }, { supabase }): Promise<ResultadoDeApagar> => {
    const { data } = await supabase.auth.getClaims();
    const emailDaSessao = typeof data?.claims.email === "string" ? data.claims.email.toLowerCase() : null;
    if (email !== emailDaSessao) return "email_nao_confere";

    // Antes de apagar: depois, a sessão não vale mais para gravar no registro.
    await registrarAcesso(supabase, "conta_apagada");
    const { error } = await supabase.rpc("apagar_minha_conta");
    if (error) throw new ErroNoBanco(error);
    await supabase.auth.signOut({ scope: "local" });
    return "apagada";
  },
);
