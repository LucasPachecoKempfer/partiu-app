"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { z } from "zod";
import { VALORES_DO_TAMANHO } from "@/dominio/tamanho-do-texto";
import { confirmacaoParaApagar } from "@/esquemas/conta";
import { lerDadosDaConta } from "../dados-da-conta";
import { entrouHaPouco } from "../entrada-recente";
import { ErroNoBanco } from "../plano/erro-no-banco";
import { exigirMesmaOrigem } from "../seguranca/origem";
import { registrarAcesso } from "../seguranca/registro-de-acesso";
import { clienteSupabase } from "../supabase";
import { lembrarDeVoltarParaAConta } from "../volta-para-a-conta";
import { acaoProtegida } from "./protegida";

/**
 * Perfil e conta (tela 14): baixar os dados, apagar a conta (LGPD) e o tamanho do texto. Passam por acaoProtegida
 * (origem, sessão, limite de pedidos, Zod), e a pessoa é sempre a da sessão.
 */

/** Tudo o que o Partiu guarda da pessoa, para o navegador montar o arquivo. */
export const baixarMeusDados = acaoProtegida(z.undefined(), "leitura", (_entrada, { supabase }) =>
  lerDadosDaConta(supabase),
);

/**
 * O botão Aa, com conta: guarda o tamanho no perfil da pessoa da sessão (a RLS só deixa alterar o
 * próprio). O layout lê de volta em cada página que abre (src/servidor/tamanho-do-texto-da-conta.ts).
 */
export const salvarTamanhoDoTexto = acaoProtegida(
  z.enum(VALORES_DO_TAMANHO),
  "gravacao",
  async (tamanho, { supabase, usuarioId }): Promise<void> => {
    const { error } = await supabase.from("perfil").update({ tamanho_texto: Number(tamanho) }).eq("id", usuarioId);
    if (error) throw new ErroNoBanco(error);
  },
);

export type ResultadoDeApagar = "apagada" | "email_nao_confere" | "entrar_de_novo";

/** Uma sessão sem e-mail não acontece no Partiu (só há senha e Google): é um erro, e não "o e-mail não confere". */
class SessaoSemEmail extends Error {
  name = "SessaoSemEmail";
}

/**
 * Apaga a conta com o plano inteiro, depois de conferir que o e-mail digitado é o da sessão e que
 * a pessoa entrou há pouco, e fecha a sessão neste navegador. Quem apaga é a função
 * apagar_minha_conta do Postgres, que só alcança a pessoa da sessão
 * (supabase/migrations/20261213200000_apagar_a_conta.sql).
 */
export const apagarConta = acaoProtegida(
  confirmacaoParaApagar,
  "gravacao",
  async ({ email }, { supabase }): Promise<ResultadoDeApagar> => {
    const sessao = await lerSessao(supabase);
    if (email !== sessao.email) return "email_nao_confere";
    if (!entrouHaPouco(sessao.amr, new Date())) return "entrar_de_novo";

    // Antes de apagar, porque depois a sessão não vale mais para gravar no registro. Se a função
    // falhar, a linha fica mesmo sem a conta ter sido apagada; o log do servidor mostra a falha.
    await registrarAcesso(supabase, "conta_apagada");
    const { error } = await supabase.rpc("apagar_minha_conta");
    if (error) throw new ErroNoBanco(error);
    await supabase.auth.signOut({ scope: "local" });
    return "apagada";
  },
);

/** O e-mail e as entradas (amr) do token da sessão, que o acaoProtegida já conferiu. */
async function lerSessao(supabase: SupabaseClient): Promise<{ email: string; amr: unknown }> {
  const { data, error } = await supabase.auth.getClaims();
  if (error) throw error;
  const email = data?.claims.email;
  if (typeof email !== "string" || !email) throw new SessaoSemEmail();
  return { email: email.toLowerCase(), amr: data?.claims.amr };
}

/**
 * "Entrar de novo", quando a entrada é antiga demais para apagar a conta: sai neste aparelho e
 * vai para Entrar. Depois de entrar (com senha, link ou Google), a pessoa volta para Perfil e conta.
 * Não grava nada além dos cookies deste navegador; como Sair, não passa por acaoProtegida.
 */
export async function entrarDeNovo(): Promise<void> {
  await exigirMesmaOrigem();
  const supabase = await clienteSupabase();
  await supabase.auth.signOut({ scope: "local" });
  await lembrarDeVoltarParaAConta();
  redirect("/entrar?aviso=entre-de-novo");
}
