import type { AtividadeEntrada } from "@/esquemas/atividade";
import type { ViagemEntrada } from "@/esquemas/viagem";
import type { Atividade, Viagem } from "./tipos";

/**
 * O que foi lido, pronto para gravar de novo: sem os campos que o repositório controla
 * (datas e "ativa"), que os esquemas .strict() recusariam.
 */

export function entradaDaAtividade(atividade: Atividade): AtividadeEntrada {
  const { feita_em, criado_em, atualizado_em, apagado_em, ...entrada } = atividade;
  return entrada;
}

export function entradaDaViagem(viagem: Viagem): ViagemEntrada {
  const { ativa, criado_em, atualizado_em, ...entrada } = viagem;
  return entrada;
}
