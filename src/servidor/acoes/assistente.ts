"use server";

import { IDEIAS_GENERICAS, programasDoDestino } from "@/catalogo";
import { diaCorrente } from "@/dominio/ficou-para-tras";
import type { FiltroDoPedido } from "@/dominio/pedido-livre";
import {
  filtroDaRespostaDaIa,
  instrucoesParaAIa,
  opcoesParaAIa,
  type OpcoesParaAIa,
} from "@/dominio/pedido-para-a-ia";
import { esquemaDaRespostaDaIa, esquemaJsonDaResposta, pedidoLivreEntrada } from "@/esquemas/pedido-livre";
import { chaveDaIa } from "../ambiente";
import { traduzirPedido } from "../assistente/tradutor";
import { criarRepositorioNoBanco } from "../plano/repositorio-no-banco";
import { descreverRecusaDaValidacao } from "../seguranca/descrever-erro";
import { CotaDaIaEsgotada, CotaDaIaSemResposta, exigirCotaDaIaDoSite } from "../seguranca/limite";
import { acaoProtegida } from "./protegida";

/**
 * O que o assistente faz com a resposta: mostra os programas do filtro, diz que não entendeu,
 * avisa que a cota grátis da IA acabou por hoje ou que a IA não respondeu. Em todos os casos, os
 * botões continuam lá.
 */
export type PedidoLivreEntendido =
  | { tipo: "entendido"; filtro: FiltroDoPedido }
  | { tipo: "nao_entendi" }
  | { tipo: "cota_esgotada" }
  | { tipo: "fora_do_ar" };

const NAO_ENTENDI = { tipo: "nao_entendi" } as const;

/**
 * Pedido livre que as palavras-chave não entenderam: vai para a IA gratuita, que o traduz para o
 * filtro dos botões (docs/plano-etapa-3.md, "Pedidos livres com o Groq").
 *
 * Só com conta, por causa do limite por pessoa (5 por dia), conferido pela acaoProtegida antes de
 * tudo; depois vem o teto do site inteiro. Sem sessão, com um dos limites estourado ou com o Redis
 * fora do ar, a frase não sai daqui. O navegador manda só a frase: as férias e o catálogo vêm da
 * conta, e o que vai para a IA é a frase e os valores aceitos, nunca o plano nem quem é a pessoa.
 */
export const entenderPedidoLivre = acaoProtegida(
  pedidoLivreEntrada,
  "pedido_livre",
  async ({ frase }, { supabase, usuarioId }): Promise<PedidoLivreEntendido> => {
    if (!chaveDaIa()) return NAO_ENTENDI;
    const viagem = await criarRepositorioNoBanco(supabase, usuarioId).viagemAtiva();
    if (!viagem) return NAO_ENTENDI;
    const programas = [...programasDoDestino(viagem.destino_id ?? null), ...IDEIAS_GENERICAS];
    const opcoes = opcoesParaAIa(viagem, diaCorrente(new Date(), viagem.fuso), programas);
    // Férias que já acabaram: não há dia para pedir, e o assistente já diz isso sozinho.
    if (opcoes.dias.length === 0) return NAO_ENTENDI;

    try {
      await exigirCotaDaIaDoSite();
    } catch (erro) {
      if (erro instanceof CotaDaIaEsgotada) return { tipo: "cota_esgotada" };
      if (erro instanceof CotaDaIaSemResposta) return { tipo: "fora_do_ar" };
      throw erro;
    }
    return perguntarAIa(frase, opcoes);
  },
);

async function perguntarAIa(frase: string, opcoes: OpcoesParaAIa): Promise<PedidoLivreEntendido> {
  const esquema = esquemaDaRespostaDaIa(opcoes);
  const traducao = await traduzirPedido(frase, instrucoesParaAIa(opcoes), esquemaJsonDaResposta(esquema));
  if (traducao.tipo === "cota_esgotada") return { tipo: "cota_esgotada" };
  if (traducao.tipo === "fora_do_ar") return { tipo: "fora_do_ar" };
  if (traducao.tipo === "falhou") return NAO_ENTENDI;

  const leitura = esquema.safeParse(traducao.json);
  if (!leitura.success) {
    console.error("IA dos pedidos livres respondeu fora do esquema.", descreverRecusaDaValidacao(leitura.error));
    return NAO_ENTENDI;
  }
  const filtro = filtroDaRespostaDaIa(leitura.data, opcoes);
  return filtro ? { tipo: "entendido", filtro } : NAO_ENTENDI;
}
