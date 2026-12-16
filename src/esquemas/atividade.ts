import { z } from "zod";
import { CATEGORIAS, DURACOES, ESTADOS_ATIVIDADE, ORIGENS_DA_ATIVIDADE, PRIORIDADES, TURNOS } from "@/dominio/tipos";
import { data, horario, id, textoCurto, textoOpcional } from "./comum";

/**
 * Atividade como chega do navegador. O mesmo esquema valida no navegador (formulário)
 * e no servidor (ação), e também o plano local que sobe na migração para a conta.
 */
export const atividadeEntrada = z
  .object({
    id,
    viagem_id: id,
    titulo: textoCurto(120),
    data: data.nullish(), // vazio = "Se der tempo"
    turno: z.enum(TURNOS).nullish(),
    turno_preferido: z.enum(TURNOS).nullish(),
    duracao: z.enum(DURACOES),
    horario: horario.nullish(),
    local: textoOpcional(200),
    nota: textoOpcional(1000),
    categoria: z.enum(CATEGORIAS).nullish(),
    prioridade: z.enum(PRIORIDADES).default("normal"),
    ao_ar_livre: z.boolean().default(false),
    data_fixa: z.boolean().default(false),
    serie_id: id.nullish(),
    preco: textoOpcional(60),
    ordem: z.number().int().min(0).max(10_000).default(0),
    estado: z.enum(ESTADOS_ATIVIDADE).default("planejada"),
    // De onde veio e, se veio do catálogo, o id do programa. Vazio vale "manual": as atividades
    // salvas no navegador antes destes campos não os têm. Só contam na criação; editar não troca.
    origem: z.enum(ORIGENS_DA_ATIVIDADE).nullish(),
    sugestao_id: id.nullish(),
  })
  .strict()
  .refine((atividade) => !(atividade.duracao === "dia_todo" && atividade.turno), {
    message: "Atividade de dia todo não tem turno",
    path: ["turno"],
  })
  .refine((atividade) => atividade.data || !atividade.turno, {
    message: "Sem data, a atividade fica em Se der tempo e não tem turno",
    path: ["turno"],
  });

export type AtividadeEntrada = z.infer<typeof atividadeEntrada>;
