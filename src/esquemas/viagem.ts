import { z } from "zod";
import { dataDentroDoAlcance, MENSAGEM_DO_PROBLEMA, problemaNasDatas, type ProblemaNasDatas } from "@/dominio/periodo";
import { GOSTOS, QUEM_VAI, RITMOS } from "@/dominio/tipos";
import { data, id, textoCurto } from "./comum";

/**
 * Viagem como chega do navegador. Não existe dono_id aqui de propósito:
 * o dono vem sempre da sessão no servidor, nunca do corpo do pedido (proteção contra IDOR).
 * `.strict()` recusa campos a mais, como dono_id ou ativa forjados.
 */
export const viagemEntrada = z
  .object({
    id,
    // O destino do catálogo (src/catalogo/). Vazio quando o destino foi digitado livre. Um id que não
    // está no catálogo não faz mal: a tela trata como destino livre.
    destino_id: id.nullish(),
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
    // As chaves ("comer_bem"), não os rótulos da tela; o banco confere a mesma lista.
    gostos: z.array(z.enum(GOSTOS)).max(20).default([]),
  })
  .strict()
  .superRefine((viagem, contexto) => {
    // As mesmas regras de datas que a tela usa (dominio/periodo), conferidas de novo antes de gravar.
    // "faltam" fica de fora: data vazia ou inválida o campo `data` já recusou, e o erro sairia em dobro.
    const problema = problemaNasDatas(viagem.data_inicio, viagem.data_fim);
    if (!problema || problema === "faltam") return;
    for (const campo of camposDoProblema(problema, viagem)) {
      contexto.addIssue({ code: "custom", message: MENSAGEM_DO_PROBLEMA[problema], path: [campo] });
    }
  });

export type ViagemEntrada = z.infer<typeof viagemEntrada>;

/**
 * Em qual campo o erro aparece. No ano fora da faixa, na data com o ano errado (ou nas duas).
 * Nos outros (volta antes da ida, viagem longa demais), na volta: é ela que não combina com a ida.
 */
function camposDoProblema(
  problema: ProblemaNasDatas,
  datas: { data_inicio: string; data_fim: string },
): ("data_inicio" | "data_fim")[] {
  if (problema !== "fora_do_alcance") return ["data_fim"];
  const campos = ["data_inicio", "data_fim"] as const;
  return campos.filter((campo) => !dataDentroDoAlcance(datas[campo]));
}
