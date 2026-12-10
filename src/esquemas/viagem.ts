import { z } from "zod";
import { MENSAGEM_DO_PROBLEMA, problemaNasDatas } from "@/dominio/periodo";
import { QUEM_VAI, RITMOS } from "@/dominio/tipos";
import { data, id, textoCurto } from "./comum";

/**
 * Viagem como chega do navegador. Não existe dono_id aqui de propósito:
 * o dono vem sempre da sessão no servidor, nunca do corpo do pedido (proteção contra IDOR).
 * `.strict()` recusa campos a mais, como dono_id ou ativa forjados.
 */
export const viagemEntrada = z
  .object({
    id,
    nome_destino: textoCurto(120),
    fuso: z.string().refine((fuso) => {
      try {
        new Intl.DateTimeFormat("pt-BR", { timeZone: fuso });
        return true;
      } catch {
        return false;
      }
    }, "Fuso desconhecido"),
    data_inicio: data,
    data_fim: data,
    quem_vai: z.enum(QUEM_VAI).nullish(),
    ritmo: z.union(RITMOS.map((ritmo) => z.literal(ritmo))),
    gostos: z.array(textoCurto(40)).max(20).default([]),
  })
  .strict()
  .superRefine((viagem, contexto) => {
    // As mesmas regras de datas que a tela usa (dominio/periodo), conferidas de novo antes de gravar.
    // "faltam" fica de fora: data vazia ou inválida o campo `data` já recusou, e o erro sairia em dobro.
    const problema = problemaNasDatas(viagem.data_inicio, viagem.data_fim);
    if (problema && problema !== "faltam") {
      contexto.addIssue({ code: "custom", message: MENSAGEM_DO_PROBLEMA[problema], path: ["data_fim"] });
    }
  });

export type ViagemEntrada = z.infer<typeof viagemEntrada>;
