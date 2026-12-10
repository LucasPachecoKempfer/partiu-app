import { z } from "zod";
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
    fuso: z.string().refine((f) => {
      try {
        new Intl.DateTimeFormat("pt-BR", { timeZone: f });
        return true;
      } catch {
        return false;
      }
    }, "Fuso desconhecido"),
    data_inicio: data,
    data_fim: data,
    quem_vai: z.enum(QUEM_VAI).nullish(),
    ritmo: z.union(RITMOS.map((r) => z.literal(r))),
    gostos: z.array(textoCurto(40)).max(20).default([]),
  })
  .strict()
  .refine((v) => v.data_fim >= v.data_inicio, {
    message: "A volta precisa ser depois da ida",
    path: ["data_fim"],
  });

export type ViagemEntrada = z.infer<typeof viagemEntrada>;
