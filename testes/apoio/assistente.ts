import type { AtividadeDoAssistente, ContextoDoAssistente, ProgramaDoAssistente } from "@/dominio/assistente";
import type { TurnoBloqueado, ViagemNoPlano } from "@/dominio/plano";

/**
 * Plano e catálogo pequenos para os testes do assistente: férias de segunda, 21, a quinta, 31
 * de dezembro de 2026, ritmo Equilibrado (2 turnos por dia), no horário de Brasília.
 */
export const VIAGEM: ViagemNoPlano = {
  data_inicio: "2026-12-21",
  data_fim: "2026-12-31",
  ritmo: 2,
  fuso: "America/Sao_Paulo",
};

/** Terça, 22, às 10h em Brasília: a manhã de hoje já começou; a tarde e a noite, não. */
export const TERCA_DEZ_HORAS = new Date("2026-12-22T13:00:00Z");
/** Dia 10, antes das férias. */
export const ANTES_DAS_FERIAS = new Date("2026-12-10T15:00:00Z");
/** Dia 2 de janeiro, depois da volta. */
export const DEPOIS_DAS_FERIAS = new Date("2027-01-02T15:00:00Z");

export type ProgramaDeTeste = ProgramaDoAssistente & { local?: string };

export function programa(id: string, campos: Partial<ProgramaDeTeste> = {}): ProgramaDeTeste {
  return {
    id,
    titulo: id,
    categoria: "cultura",
    gostos: [],
    duracao: "turno_todo",
    turnos: ["manha", "tarde", "noite"],
    preco: "ate_30",
    ao_ar_livre: false,
    ...campos,
  };
}

export type AtividadeDeTeste = AtividadeDoAssistente & { titulo: string };

/** Uma atividade planejada de turno todo. */
export function atividade(
  id: string,
  data: string,
  turno: AtividadeDeTeste["turno"],
  campos: Partial<AtividadeDeTeste> = {},
): AtividadeDeTeste {
  return { id, titulo: id, data, turno, duracao: "turno_todo", estado: "planejada", ...campos };
}

export function contexto(
  atividades: AtividadeDeTeste[] = [],
  {
    agora = TERCA_DEZ_HORAS,
    bloqueados = [],
    viagem = VIAGEM,
  }: { agora?: Date; bloqueados?: TurnoBloqueado[]; viagem?: ViagemNoPlano } = {},
): ContextoDoAssistente<AtividadeDeTeste> {
  return { viagem, atividades, bloqueados, agora };
}

export function catalogo(programas: ProgramaDeTeste[], dispensados: string[] = []) {
  return { programas, gostos: [], dispensados: new Set(dispensados) };
}
