import { dataNoFuso, somarDias } from "./datas";
import {
  contaNoPlano,
  montarOcupacao,
  respeitaRitmo,
  turnoJaComecou,
  vagasLivres,
  VAGAS_POR_TURNO,
  type AtividadeNoPlano,
  type OcupacaoDia,
  type TurnoBloqueado,
  type ViagemNoPlano,
} from "./plano";
import { TURNOS, type Turno } from "./tipos";

/** "Se der tempo" é a lista de atividades sem data. Nada sai dela sozinho. */
export function listaSeDerTempo<T extends AtividadeNoPlano>(atividades: readonly T[]): T[] {
  return atividades.filter(
    (atividade) => !atividade.data && atividade.estado === "planejada" && contaNoPlano(atividade),
  );
}

export type AvisoTurnoLivre<T> = { data: string; turno: Turno; atividades: T[] };

/**
 * Turnos livres de hoje e amanhã com itens de "Se der tempo" que preferem aquele turno.
 * No MVP, sem assistente, o cronograma mostra o aviso ao lado do turno livre.
 */
export function avisosDeTurnoLivre<T extends AtividadeNoPlano>(contexto: {
  viagem: ViagemNoPlano;
  atividades: readonly T[];
  bloqueados: readonly TurnoBloqueado[];
  agora: Date;
}): AvisoTurnoLivre<T>[] {
  const { viagem, atividades, bloqueados, agora } = contexto;
  // Dia todo não cabe num turno; ele espera a pessoa escolher o dia.
  const comTurnoPreferido = listaSeDerTempo(atividades).filter(
    (atividade) => atividade.turno_preferido && atividade.duracao !== "dia_todo",
  );
  if (comTurnoPreferido.length === 0) return [];

  const ocupacao = montarOcupacao(atividades, bloqueados);
  const hoje = dataNoFuso(agora, viagem.fuso);
  const hojeEAmanha = [hoje, somarDias(hoje, 1)].filter(
    (data) => data >= viagem.data_inicio && data <= viagem.data_fim,
  );

  const avisos: AvisoTurnoLivre<T>[] = [];
  for (const data of hojeEAmanha) {
    for (const turno of TURNOS) {
      if (!turnoEstaLivre(ocupacao.get(data), data, turno, viagem, agora)) continue;

      const querEsteTurno = comTurnoPreferido.filter(
        (atividade) => atividade.turno_preferido === turno,
      );
      if (querEsteTurno.length > 0) avisos.push({ data, turno, atividades: querEsteTurno });
    }
  }
  return avisos;
}

/** Cada sugestão é um item num dia e turno: "Agora não" dispensa só aquela combinação. */
export function chaveDaSugestao(atividade: { id: string }, lugar: { data: string; turno: Turno }): string {
  return `${atividade.id} ${lugar.data} ${lugar.turno}`;
}

/** Tira os itens dispensados com "Agora não"; o turno que fica sem nenhum sai da lista. */
export function semAsDispensadas<T extends AtividadeNoPlano>(
  avisos: readonly AvisoTurnoLivre<T>[],
  dispensadas: ReadonlySet<string>,
): AvisoTurnoLivre<T>[] {
  return avisos
    .map((aviso) => ({
      ...aviso,
      atividades: aviso.atividades.filter((atividade) => !dispensadas.has(chaveDaSugestao(atividade, aviso))),
    }))
    .filter((aviso) => aviso.atividades.length > 0);
}

/** Livre = ainda não começou, sem atividade, sem bloqueio e sem estourar o ritmo do dia. */
function turnoEstaLivre(
  dia: OcupacaoDia | undefined,
  data: string,
  turno: Turno,
  viagem: ViagemNoPlano,
  agora: Date,
): boolean {
  return (
    !turnoJaComecou(data, turno, agora, viagem.fuso) &&
    vagasLivres(dia, turno) === VAGAS_POR_TURNO &&
    respeitaRitmo(dia, turno, viagem.ritmo)
  );
}
