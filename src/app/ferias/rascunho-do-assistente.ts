import { atividadeDoPrograma } from "@/catalogo/atividade-do-programa";
import type { ProgramaOuIdeia } from "@/catalogo/esquema";
import { diasEntre } from "@/dominio/datas";
import { turnoJaComecou } from "@/dominio/plano";
import type { ItemDoRascunho } from "@/dominio/rascunho";
import { TURNOS, type Turno } from "@/dominio/tipos";
import type { AtividadeEntrada } from "@/esquemas/atividade";

/** Um item do rascunho com o programa inteiro, para a tela mostrar o título e a categoria. */
export type ItemNaTela = ItemDoRascunho<ProgramaOuIdeia>;

/** `jaComecou`: o turno não recebe mais programa, como no rascunho montado. */
export type TurnoNaTela = { turno: Turno; ocupado: boolean; jaComecou: boolean; itens: ItemNaTela[] };

/** Um dia do rascunho: um passeio de dia todo, ou os três turnos com o que caiu em cada um. */
export type DiaNaTela = { data: string; diaTodo: ItemNaTela | null; turnos: TurnoNaTela[] };

/**
 * Todos os dias das férias, até os que ficaram sem programa, para o + de cada turno aparecer.
 * Um turno marcado como ocupado ou que já começou aparece sem o +, porque o rascunho não mexe nele.
 */
export function diasNaTela(
  itens: readonly ItemNaTela[],
  periodo: { inicio: string; fim: string },
  bloqueados: readonly { data: string; turno: Turno }[],
  relogio: { agora: Date; fuso: string },
): DiaNaTela[] {
  return diasEntre(periodo.inicio, periodo.fim).map((data) => {
    const doDia = itens.filter((item) => item.data === data);
    const diaTodo = doDia.find((item) => item.turno === null) ?? null;
    if (diaTodo) return { data, diaTodo, turnos: [] };

    const turnos = TURNOS.map((turno) => ({
      turno,
      ocupado: bloqueados.some((bloqueio) => bloqueio.data === data && bloqueio.turno === turno),
      jaComecou: turnoJaComecou(data, turno, relogio.agora, relogio.fuso),
      itens: doDia.filter((item) => item.turno === turno),
    }));
    return { data, diaTodo: null, turnos };
  });
}

/** "16 dias, 41 atividades", no alto do painel. */
export function contagemDoRascunho(dias: number, atividades: number): string {
  const textoDosDias = dias === 1 ? "1 dia" : `${dias} dias`;
  const textoDasAtividades = atividades === 1 ? "1 atividade" : `${atividades} atividades`;
  return `${textoDosDias}, ${textoDasAtividades}`;
}

/**
 * As atividades que "Salvar no cronograma" grava, com a origem "rascunho". `idDoItem` devolve
 * sempre a mesma id para o mesmo item: tentar de novo depois de uma falha não duplica.
 */
export function atividadesDoRascunho(
  itens: readonly ItemNaTela[],
  viagemId: string,
  idDoItem: (item: ItemNaTela) => string,
): AtividadeEntrada[] {
  const quantosNoTurno = new Map<string, number>();
  return itens.map((item) => {
    // Dois programas no mesmo turno entram na ordem em que aparecem no rascunho.
    const lugar = `${item.data}/${item.turno}`;
    const ordem = quantosNoTurno.get(lugar) ?? 0;
    quantosNoTurno.set(lugar, ordem + 1);
    return atividadeDoPrograma(item.programa, item, { id: idDoItem(item), viagemId, ordem, origem: "rascunho" });
  });
}
