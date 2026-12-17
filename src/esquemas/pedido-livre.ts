import { z } from "zod";
import {
  DIAS_POR_RESPOSTA,
  NENHUM_PROGRAMA,
  TANTO_FAZ,
  TIPOS_PARA_A_IA,
  type OpcoesParaAIa,
  type RespostaDaIa,
} from "@/dominio/pedido-para-a-ia";
import { TURNOS } from "@/dominio/tipos";

/** O mesmo limite do campo do assistente: um pedido, não um texto. */
export const TAMANHO_MAXIMO_DO_PEDIDO = 200;

/** O que o navegador manda: só a frase. A viagem e o catálogo, o servidor lê da conta. */
export const pedidoLivreEntrada = z
  .object({ frase: z.string().trim().min(1).max(TAMANHO_MAXIMO_DO_PEDIDO) })
  .strict();

/** Um enum do Zod precisa de pelo menos um valor; sem nenhum, só a lista vazia passa. */
function umDestes(valores: readonly string[]) {
  const [primeiro, ...outros] = valores;
  return primeiro === undefined ? z.never() : z.enum([primeiro, ...outros]);
}

/**
 * A resposta que a IA tem de dar, com os valores que ela pode escolher. Vale duas vezes: vira o
 * esquema JSON mandado à IA (que, no modo estrito, só escreve o que ele aceita) e confere a resposta
 * de novo quando ela volta, porque a resposta de um serviço de fora não é confiável. Campo a mais,
 * dia fora das férias, nome de programa inventado ou texto no lugar de um valor: a resposta toda
 * é recusada, e o assistente diz que não entendeu.
 */
export function esquemaDaRespostaDaIa(opcoes: OpcoesParaAIa): z.ZodType<RespostaDaIa> {
  return z
    .object({
      // O limite de dias fica num refine, que não vai para o esquema JSON: nem todo modo estrito aceita maxItems.
      dias: z
        .array(umDestes(opcoes.dias.map((dia) => dia.data)))
        .refine((dias) => dias.length <= DIAS_POR_RESPOSTA, "Dias demais."),
      turno: z.enum([...TURNOS, TANTO_FAZ]),
      tipo: z.enum([...(Object.keys(TIPOS_PARA_A_IA) as (keyof typeof TIPOS_PARA_A_IA)[]), TANTO_FAZ]),
      preco: z.enum(["de_graca", "barato", TANTO_FAZ]),
      programa: z.enum([...opcoes.programas.map((programa) => programa.titulo), NENHUM_PROGRAMA]),
    })
    .strict();
}

/** O esquema JSON que vai para a IA, sem o "$schema", que não faz parte do pedido. */
export function esquemaJsonDaResposta(esquema: z.ZodType): Record<string, unknown> {
  const json: Record<string, unknown> = { ...z.toJSONSchema(esquema) };
  delete json.$schema;
  return json;
}
