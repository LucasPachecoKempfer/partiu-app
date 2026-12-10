import { diasEntre, somarDias } from "./datas";
import {
  montarOcupacao,
  respeitaRitmo,
  turnoJaComecou,
  vagasLivres,
  VAGAS_DA_DURACAO,
  type AtividadeNoPlano,
  type OcupacaoDia,
  type TurnoBloqueado,
  type ViagemNoPlano,
} from "./plano";
import { turnoDoHorario } from "./turnos";
import { TURNOS, type Categoria, type Duracao, type Turno } from "./tipos";

/** O que a pessoa preencheu na gaveta de Nova atividade. */
export type PedidoEncaixe = {
  duracao: Duracao;
  categoria?: Categoria | null;
  horario?: string | null;
};

export type ContextoEncaixe = {
  viagem: ViagemNoPlano;
  atividades: readonly AtividadeNoPlano[];
  bloqueados: readonly TurnoBloqueado[];
  agora: Date;
};

/**
 * Onde a atividade vai entrar. Dia todo vem com turno null.
 * null quer dizer "Se der tempo": nenhum turno serviu.
 */
export type Encaixe = { data: string; turno: Turno | null } | null;

export const AVISO_SEM_TURNO = "Não achei um turno livre. Ficou em Se der tempo.";

/** O turno que combina com cada categoria. Descanso serve em qualquer um. */
export const TURNO_DA_CATEGORIA: Partial<Record<Categoria, Turno>> = {
  ar_livre: "manha",
  cultura: "tarde",
  comida_festa: "noite",
};

/** Pesos do modelo v1 [Suposição: ponto de partida, ajustar com uso real]. */
export const PONTOS = {
  combinaComCategoria: 3,
  turnoVazio: 2,
  diaAbaixoDaMedia: 1,
  depoisDeDiaTodo: -1,
} as const;

type Candidato = { data: string; turno: Turno | null; noRitmo: boolean; pontos: number };

/**
 * "O Partiu encaixa": escolhe o primeiro turno livre que respeita o ritmo,
 * preferindo o turno que combina com a categoria. Só propõe; quem grava é o Salvar.
 * Passo a passo em docs/modelo-de-dados.md, "Regra: O Partiu encaixa".
 */
export function encaixar(pedido: PedidoEncaixe, contexto: ContextoEncaixe): Encaixe {
  const { viagem, atividades, bloqueados, agora } = contexto;
  const ocupacao = montarOcupacao(atividades, bloqueados);
  const dias = diasEntre(viagem.data_inicio, viagem.data_fim);
  const media = mediaDeAtividades(dias, ocupacao);

  const candidatos: Candidato[] = [];
  for (const data of dias) {
    const dia = ocupacao.get(data);
    const pontosDoDia =
      ((dia?.atividades ?? 0) < media ? PONTOS.diaAbaixoDaMedia : 0) +
      (ocupacao.get(somarDias(data, -1))?.diaTodo ? PONTOS.depoisDeDiaTodo : 0);

    if (pedido.duracao === "dia_todo") {
      // 1 e 2. O dia inteiro ainda pela frente, sem nenhuma atividade e sem bloqueio.
      if (turnoJaComecou(data, "manha", agora, viagem.fuso)) continue;
      if (dia && (dia.atividades > 0 || TURNOS.some((t) => dia.bloqueado[t]))) continue;
      candidatos.push({ data, turno: null, noRitmo: true, pontos: pontosDoDia });
      continue;
    }

    const precisa = VAGAS_DA_DURACAO[pedido.duracao];
    // 3. Com horário, só o turno daquele horário.
    const turnos = pedido.horario ? [turnoDoHorario(pedido.horario)] : TURNOS;
    for (const turno of turnos) {
      // 1. Turnos que já começaram ficam de fora.
      if (turnoJaComecou(data, turno, agora, viagem.fuso)) continue;
      // 2. Sem vaga para a duração pedida.
      if (vagasLivres(dia, turno) < precisa) continue;
      candidatos.push({
        data,
        turno,
        noRitmo: respeitaRitmo(dia, turno, viagem.ritmo),
        pontos: pontosDoDia + pontosDoTurno(pedido, dia, turno),
      });
    }
  }

  // 4. Dias que já bateram o ritmo só entram se não houver outro jeito.
  const noRitmo = candidatos.filter((c) => c.noRitmo);
  const grupo = noRitmo.length > 0 ? noRitmo : candidatos;

  // 5. Maior pontuação; no empate, a data mais cedo (e o turno mais cedo).
  // 6. Nenhum candidato: Se der tempo.
  let melhor: Candidato | undefined;
  for (const c of grupo) {
    if (!melhor || c.pontos > melhor.pontos) melhor = c;
  }
  return melhor ? { data: melhor.data, turno: melhor.turno } : null;
}

function pontosDoTurno(pedido: PedidoEncaixe, dia: OcupacaoDia | undefined, turno: Turno): number {
  let pontos = 0;
  if (pedido.categoria && TURNO_DA_CATEGORIA[pedido.categoria] === turno) {
    pontos += PONTOS.combinaComCategoria;
  }
  if (!dia?.temAtividade[turno]) pontos += PONTOS.turnoVazio;
  return pontos;
}

function mediaDeAtividades(dias: readonly string[], ocupacao: Map<string, OcupacaoDia>): number {
  if (dias.length === 0) return 0;
  const total = dias.reduce((soma, d) => soma + (ocupacao.get(d)?.atividades ?? 0), 0);
  return total / dias.length;
}
