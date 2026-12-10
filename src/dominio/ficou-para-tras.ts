import { dataNoFuso } from "./datas";
import { contaNoPlano, type AtividadeNoPlano, type ViagemNoPlano } from "./plano";
import { TURNOS, type Turno } from "./tipos";

/** O dia acaba às 4h do dia seguinte, para a Noite poder ir até de madrugada [Suposição do modelo v1]. */
export const HORA_DO_CORTE = 4;

/** O dia "de agora" para o Ficou para trás: até as 3h59 ainda conta como o dia anterior. */
export function diaCorrente(agora: Date, fuso: string): string {
  return dataNoFuso(new Date(agora.getTime() - HORA_DO_CORTE * 60 * 60 * 1000), fuso);
}

/**
 * Uma atividade planejada vira "Ficou para trás" quando o dia dela acaba sem ela ser marcada.
 * Não viram: data fixa (o compromisso passou, não dá para remarcar), cópias de
 * "Repetir todo dia" (a de hoje já está lá) e o que está em "Se der tempo" (sem data).
 */
export function deveFicarParaTras(atividade: AtividadeNoPlano, agora: Date, fuso: string): boolean {
  return (
    atividade.estado === "planejada" &&
    !!atividade.data &&
    !atividade.data_fixa &&
    !atividade.serie_id &&
    contaNoPlano(atividade) &&
    atividade.data < diaCorrente(agora, fuso)
  );
}

/** As atividades que devem mudar de planejada para ficou_para_tras agora. */
export function queFicaramParaTras<T extends AtividadeNoPlano>(
  atividades: readonly T[],
  agora: Date,
  fuso: string,
): T[] {
  return atividades.filter((atividade) => deveFicarParaTras(atividade, agora, fuso));
}

/**
 * O que o cartão "Ficou para trás" mostra, a mais recente primeiro.
 * Quando a viagem acaba, o cartão some: o que ficou para trás fica só no histórico.
 */
export function cartaoFicouParaTras<T extends AtividadeNoPlano>(
  atividades: readonly T[],
  viagem: ViagemNoPlano,
  agora: Date,
): T[] {
  const viagemAcabou = diaCorrente(agora, viagem.fuso) > viagem.data_fim;
  if (viagemAcabou) return [];

  return atividades
    .filter((atividade) => atividade.estado === "ficou_para_tras" && contaNoPlano(atividade))
    .sort(maisRecentePrimeiro);
}

function maisRecentePrimeiro(primeira: AtividadeNoPlano, segunda: AtividadeNoPlano): number {
  const porData = (segunda.data ?? "").localeCompare(primeira.data ?? "");
  if (porData !== 0) return porData;
  return ordemDoTurno(segunda.turno) - ordemDoTurno(primeira.turno);
}

/** Dia todo (sem turno) conta como antes da Manhã. */
function ordemDoTurno(turno: Turno | null | undefined): number {
  return turno ? TURNOS.indexOf(turno) : -1;
}
