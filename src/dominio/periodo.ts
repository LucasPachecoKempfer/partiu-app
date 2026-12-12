import { dataExiste, quantidadeDeDias } from "./datas";

/**
 * Limites das datas da viagem. Sem eles, um ano digitado errado (2062 em vez de 2026)
 * vira uma viagem de milhares de dias e trava as telas que listam os dias.
 * O teto de 366 dias foi decidido pelo Lucas e é o mesmo do banco (check em supabase/migrations).
 * A faixa de anos só serve para pegar erro de digitação; o banco confere a mesma faixa.
 */
export const DIAS_MAXIMOS_DA_VIAGEM = 366;
export const PRIMEIRA_DATA_ACEITA = "2000-01-01";
export const ULTIMA_DATA_ACEITA = "2100-12-31";

export type ProblemaNasDatas = "faltam" | "fora_do_alcance" | "volta_antes_da_ida" | "longa_demais";

export const MENSAGEM_DO_PROBLEMA: Record<ProblemaNasDatas, string> = {
  faltam: "Escolha a ida e a volta.",
  fora_do_alcance: "Confira o ano das datas.",
  volta_antes_da_ida: "A volta precisa ser depois da ida.",
  longa_demais: `A viagem pode ter no máximo ${DIAS_MAXIMOS_DA_VIAGEM} dias.`,
};

/** O que há de errado com a ida e a volta, ou null se estão boas. */
export function problemaNasDatas(inicio: string, fim: string): ProblemaNasDatas | null {
  if (!dataExiste(inicio) || !dataExiste(fim)) return "faltam";
  if (!dataDentroDoAlcance(inicio) || !dataDentroDoAlcance(fim)) return "fora_do_alcance";
  if (fim < inicio) return "volta_antes_da_ida";
  if (quantidadeDeDias(inicio, fim) > DIAS_MAXIMOS_DA_VIAGEM) return "longa_demais";
  return null;
}

export function datasSaoValidas(inicio: string, fim: string): boolean {
  return problemaNasDatas(inicio, fim) === null;
}

/**
 * Só o que cai entre a ida e a volta (inclusive). Com datas inválidas, nada.
 * Serve para turnos ocupados e atividades quando a pessoa muda as datas.
 */
export function dentroDasDatas<Item extends { data: string }>(
  itens: readonly Item[],
  inicio: string,
  fim: string,
): Item[] {
  if (!datasSaoValidas(inicio, fim)) return [];
  return itens.filter((item) => item.data >= inicio && item.data <= fim);
}

/** O ano está entre 2000 e 2100? Fora disso, quase sempre é erro de digitação. */
export function dataDentroDoAlcance(data: string): boolean {
  return data >= PRIMEIRA_DATA_ACEITA && data <= ULTIMA_DATA_ACEITA;
}
