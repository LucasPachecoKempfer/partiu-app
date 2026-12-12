import { novoId } from "@/dominio/ids";
import { MENSAGEM_DO_PROBLEMA, problemaNasDatas } from "@/dominio/periodo";
import { FUSO_PADRAO } from "@/dominio/tipos";
import type { ViagemEntrada } from "@/esquemas/viagem";
import type { Viagem } from "@/repositorio/tipos";

/**
 * O que o formulário de férias guarda enquanto a pessoa preenche. Tem o formato da viagem,
 * mas as datas podem estar vazias (""): confira com datasSaoValidas antes de calcular com elas.
 */
export type RascunhoDasFerias = ViagemEntrada;

export type ErrosFerias = { destino?: string; datas?: string };

/** O formulário abre com a viagem salva, ou em branco para uma viagem nova. */
export function rascunhoInicial(viagem: Viagem | null): RascunhoDasFerias {
  if (viagem) {
    // Tudo menos os campos que o repositório controla (o esquema .strict() recusaria).
    const { ativa, criado_em, atualizado_em, ...rascunho } = viagem;
    return rascunho;
  }
  return {
    id: novoId(),
    nome_destino: "",
    fuso: FUSO_PADRAO,
    data_inicio: "",
    data_fim: "",
    quem_vai: null,
    ritmo: 2,
    gostos: [],
  };
}

/** As mensagens que a pessoa vê. O esquema Zod confere de novo na hora de gravar. */
export function validarFerias(rascunho: RascunhoDasFerias): ErrosFerias {
  const erros: ErrosFerias = {};
  if (!rascunho.nome_destino.trim()) erros.destino = "Diga para onde vocês vão.";

  const problema = problemaNasDatas(rascunho.data_inicio, rascunho.data_fim);
  if (problema) erros.datas = MENSAGEM_DO_PROBLEMA[problema];

  return erros;
}

export function temErros(erros: ErrosFerias): boolean {
  return Boolean(erros.destino || erros.datas);
}
