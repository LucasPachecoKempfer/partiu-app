import { dataPorExtenso, noDiaDaSemana, somarDias } from "./datas";
import {
  contaNoPlano,
  diaEstaLivre,
  montarOcupacao,
  respeitaRitmo,
  vagasLivres,
  VAGAS_DA_DURACAO,
  type AtividadeNoPlano,
  type TurnoBloqueado,
  type ViagemNoPlano,
} from "./plano";
import { TURNO_NA_FRASE, TURNOS, type Turno } from "./tipos";

/** O que o cronograma precisa para ordenar as atividades de um turno. */
type AtividadeDoDia = AtividadeNoPlano & { ordem?: number };

export type AtividadesDoDia<Atividade> = {
  /** "O dia todo" ocupa os três turnos e aparece antes deles. */
  diaTodo: Atividade[];
  porTurno: Record<Turno, Atividade[]>;
  /** Tem dia mas não tem turno (o esquema permite). Não ocupa turno nenhum, como no encaixe. */
  semTurno: Atividade[];
};

/**
 * As atividades de um dia, separadas por turno e ordenadas pelo horário
 * (as sem horário vão depois, na ordem em que a pessoa deixou).
 * Descartadas e apagadas não aparecem.
 */
export function atividadesDoDia<Atividade extends AtividadeDoDia>(
  atividades: readonly Atividade[],
  data: string,
): AtividadesDoDia<Atividade> {
  const doDia = atividades
    .filter((atividade) => atividade.data === data && contaNoPlano(atividade))
    .sort(porHorarioEOrdem);
  const diaTodo = doDia.filter((atividade) => atividade.duracao === "dia_todo");
  const emTurnos = doDia.filter((atividade) => atividade.duracao !== "dia_todo");

  const porTurno = Object.fromEntries(
    TURNOS.map((turno) => [turno, emTurnos.filter((atividade) => atividade.turno === turno)]),
  ) as Record<Turno, Atividade[]>;

  return { diaTodo, porTurno, semTurno: emTurnos.filter((atividade) => !atividade.turno) };
}

/** A semana não tem nenhuma atividade nem turno ocupado: o cronograma mostra o convite "Nada marcado". */
export function semanaEstaVazia(
  dias: readonly string[],
  atividades: readonly AtividadeNoPlano[],
  bloqueados: readonly TurnoBloqueado[],
): boolean {
  const naSemana = (data: string | null | undefined) => Boolean(data && dias.includes(data));
  return (
    !atividades.some((atividade) => naSemana(atividade.data) && contaNoPlano(atividade)) &&
    !bloqueados.some((bloqueio) => naSemana(bloqueio.data))
  );
}

/** "1 de 3 feitas": quantas do dia já foram marcadas. */
export function progressoDoDia(dia: AtividadesDoDia<AtividadeNoPlano>): { feitas: number; total: number } {
  const todas = [dia.diaTodo, ...TURNOS.map((turno) => dia.porTurno[turno]), dia.semTurno].flat();
  return {
    feitas: todas.filter((atividade) => atividade.estado === "feita").length,
    total: todas.length,
  };
}

/**
 * Quando a atividade estava marcada, como o cartão Ficou para trás diz:
 * "ontem à noite", "no domingo de manhã", "em 14 de dezembro".
 * `hoje` é o dia da regra das 4h (diaCorrente), o mesmo que decide o que ficou para trás.
 */
export function quandoEstava(data: string, turno: Turno | null | undefined, hoje: string): string {
  const noTurno = turno ? ` ${TURNO_NA_FRASE[turno]}` : "";
  if (data === somarDias(hoje, -1)) return `ontem${noTurno}`;

  const nestaSemana = data > somarDias(hoje, -7) && data < hoje;
  if (nestaSemana) return `${noDiaDaSemana(data)}${noTurno}`;
  return `em ${dataPorExtenso(data)}${noTurno}`;
}

export type Remarcacao = { data: string; turno: Turno | null };

/**
 * Onde cabe amanhã quem ficou para trás: o mesmo turno, senão outro turno de amanhã,
 * sempre com vaga, sem turno bloqueado e dentro do ritmo. Dia todo só cabe em dia inteiro livre.
 * Não cabendo (ou no último dia das férias), devolve null: a atividade vai para Se der tempo.
 * `hoje` é o dia da regra das 4h (diaCorrente): à 1h da manhã, "amanhã" ainda é o dia que começou.
 */
export function ondeRemarcar(
  atividade: AtividadeNoPlano,
  plano: {
    viagem: ViagemNoPlano;
    atividades: readonly AtividadeNoPlano[];
    bloqueados: readonly TurnoBloqueado[];
    hoje: string;
  },
): Remarcacao | null {
  const amanha = somarDias(plano.hoje, 1);
  if (amanha > plano.viagem.data_fim) return null;

  const outras = plano.atividades.filter((outra) => outra.id !== atividade.id);
  const ocupacaoDeAmanha = montarOcupacao(outras, plano.bloqueados).get(amanha);

  if (atividade.duracao === "dia_todo") {
    return diaEstaLivre(ocupacaoDeAmanha) ? { data: amanha, turno: null } : null;
  }

  const vagasNecessarias = VAGAS_DA_DURACAO[atividade.duracao];
  const turnoQueCabe = turnosNaOrdemDePreferencia(atividade.turno).find(
    (turno) =>
      vagasLivres(ocupacaoDeAmanha, turno) >= vagasNecessarias &&
      respeitaRitmo(ocupacaoDeAmanha, turno, plano.viagem.ritmo),
  );
  return turnoQueCabe ? { data: amanha, turno: turnoQueCabe } : null;
}

/** O turno de antes primeiro, depois os outros na ordem do dia. */
function turnosNaOrdemDePreferencia(turnoDeAntes: Turno | null | undefined): Turno[] {
  if (!turnoDeAntes) return [...TURNOS];
  return [turnoDeAntes, ...TURNOS.filter((turno) => turno !== turnoDeAntes)];
}

function porHorarioEOrdem(primeira: AtividadeDoDia, segunda: AtividadeDoDia): number {
  if (primeira.horario && segunda.horario) return primeira.horario.localeCompare(segunda.horario);
  if (primeira.horario) return -1;
  if (segunda.horario) return 1;
  return (primeira.ordem ?? 0) - (segunda.ordem ?? 0);
}
