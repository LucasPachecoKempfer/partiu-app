import { dataNoFuso, somarDias } from "./datas";
import {
  contaNoPlano,
  montarOcupacao,
  respeitaRitmo,
  turnoJaComecou,
  vagasLivres,
  VAGAS_POR_TURNO,
  type AtividadeNoPlano,
  type TurnoBloqueado,
  type ViagemNoPlano,
} from "./plano";
import { TURNOS, type Turno } from "./tipos";

/** "Se der tempo" é a lista de atividades sem data. Nada sai dela sozinho. */
export function listaSeDerTempo<T extends AtividadeNoPlano>(atividades: readonly T[]): T[] {
  return atividades.filter((a) => !a.data && a.estado === "planejada" && contaNoPlano(a));
}

export type AvisoTurnoLivre<T> = { data: string; turno: Turno; atividades: T[] };

/**
 * Turnos livres de hoje e amanhã com itens de "Se der tempo" que preferem aquele turno.
 * No MVP, sem assistente, o cronograma mostra o aviso ao lado do turno livre.
 * Livre = ainda não começou, sem atividade, sem bloqueio e sem estourar o ritmo do dia.
 */
export function avisosDeTurnoLivre<T extends AtividadeNoPlano>(contexto: {
  viagem: ViagemNoPlano;
  atividades: readonly T[];
  bloqueados: readonly TurnoBloqueado[];
  agora: Date;
}): AvisoTurnoLivre<T>[] {
  const { viagem, atividades, bloqueados, agora } = contexto;
  // Dia todo não cabe num turno; ele espera a pessoa escolher o dia.
  const pendentes = listaSeDerTempo(atividades).filter(
    (a) => a.turno_preferido && a.duracao !== "dia_todo",
  );
  if (pendentes.length === 0) return [];

  const ocupacao = montarOcupacao(atividades, bloqueados);
  const hoje = dataNoFuso(agora, viagem.fuso);
  const avisos: AvisoTurnoLivre<T>[] = [];

  for (const data of [hoje, somarDias(hoje, 1)]) {
    if (data < viagem.data_inicio || data > viagem.data_fim) continue;
    const dia = ocupacao.get(data);
    for (const turno of TURNOS) {
      if (turnoJaComecou(data, turno, agora, viagem.fuso)) continue;
      if (vagasLivres(dia, turno) < VAGAS_POR_TURNO) continue;
      if (!respeitaRitmo(dia, turno, viagem.ritmo)) continue;
      const combinam = pendentes.filter((a) => a.turno_preferido === turno);
      if (combinam.length > 0) avisos.push({ data, turno, atividades: combinam });
    }
  }
  return avisos;
}
