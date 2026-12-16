import type { OrigemDaAtividade, Turno } from "@/dominio/tipos";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import { ROTULO_FAIXA_DE_PRECO, type ProgramaOuIdeia } from "./esquema";

/**
 * A atividade que entra no cronograma quando a pessoa aceita um programa do catálogo, pelo
 * rascunho das férias ou por uma sugestão. Leva a origem e o id do programa; a dica vira a nota
 * e a faixa de preço vai como texto ("Até R$ 30").
 */
export function atividadeDoPrograma(
  programa: ProgramaOuIdeia,
  lugar: { data: string; turno: Turno | null; horario: string | null },
  identificacao: { id: string; viagemId: string; ordem: number; origem: Exclude<OrigemDaAtividade, "manual"> },
): AtividadeEntrada {
  return {
    id: identificacao.id,
    viagem_id: identificacao.viagemId,
    titulo: programa.titulo,
    data: lugar.data,
    turno: lugar.turno,
    turno_preferido: null,
    duracao: programa.duracao,
    horario: lugar.horario,
    // As ideias genéricas não têm lugar: servem em qualquer cidade.
    local: "local" in programa ? programa.local : null,
    nota: programa.dica,
    categoria: programa.categoria,
    prioridade: "normal",
    ao_ar_livre: programa.ao_ar_livre,
    data_fixa: false,
    serie_id: null,
    preco: ROTULO_FAIXA_DE_PRECO[programa.preco],
    ordem: identificacao.ordem,
    estado: "planejada",
    origem: identificacao.origem,
    sugestao_id: programa.id,
  };
}
