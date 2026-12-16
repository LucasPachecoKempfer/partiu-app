import { diasEntre, somarDias } from "./datas";
import {
  diaEstaLivre,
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

/** O que a pessoa preencheu na gaveta de Nova atividade, ou o que um item do Se der tempo já tem. */
export type PedidoEncaixe = {
  duracao: Duracao;
  categoria?: Categoria | null;
  horario?: string | null;
  /**
   * O turno que a pessoa já tinha escolhido: o turno preferido de um item do Se der tempo, ou o
   * turno onde estava o que ficou para trás. Ganha pontos, mas não obriga, como o horário.
   */
  turnoPreferido?: Turno | null;
  /**
   * Os únicos turnos em que pode entrar: um programa do catálogo que só faz sentido à noite.
   * Sem a lista, vale qualquer turno. O horário, quando há, decide antes dela.
   */
  turnosPossiveis?: readonly Turno[];
  /** Os únicos dias em que pode entrar: o assistente, quando a pessoa pede "algo para sábado". */
  diasPossiveis?: readonly string[];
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

/** Aparece na gaveta Nova atividade, antes de salvar, quando o encaixe não acha lugar. */
export const AVISO_SEM_TURNO = "Não achei um turno livre. Vai para Se der tempo.";

/** O turno que combina com cada categoria. Descanso serve em qualquer um. */
export const TURNO_DA_CATEGORIA: Partial<Record<Categoria, Turno>> = {
  ar_livre: "manha",
  cultura: "tarde",
  comida_festa: "noite",
};

/** Pesos do modelo v1 [Suposição: ponto de partida, ajustar com uso real]. */
export const PONTOS = {
  turnoPreferido: 4,
  combinaComCategoria: 3,
  turnoVazio: 2,
  diaAbaixoDaMedia: 1,
  depoisDeDiaTodo: -1,
} as const;

/** Um lugar onde a atividade caberia, com a nota que ele recebeu. */
type Candidato = {
  data: string;
  turno: Turno | null;
  dentroDoRitmo: boolean;
  pontos: number;
};

/** O que todo cálculo do encaixe consulta, montado uma vez só. */
type Plano = ContextoEncaixe & {
  dias: string[];
  ocupacao: Map<string, OcupacaoDia>;
  mediaDeAtividadesPorDia: number;
};

/**
 * "O Partiu encaixa": escolhe o primeiro turno livre que respeita o ritmo,
 * preferindo o turno que combina com a categoria. Só propõe; quem grava é o Salvar.
 * Passo a passo em docs/modelo-de-dados.md, "Regra: O Partiu encaixa".
 */
export function encaixar(pedido: PedidoEncaixe, contexto: ContextoEncaixe): Encaixe {
  const plano = montarPlano(contexto);
  const candidatos =
    pedido.duracao === "dia_todo"
      ? diasInteirosLivres(pedido, plano)
      : turnosComVaga(pedido, VAGAS_DA_DURACAO[pedido.duracao], plano);

  const melhor = escolherMelhor(candidatos);
  return melhor ? { data: melhor.data, turno: melhor.turno } : null;
}

function montarPlano(contexto: ContextoEncaixe): Plano {
  const dias = diasEntre(contexto.viagem.data_inicio, contexto.viagem.data_fim);
  const ocupacao = montarOcupacao(contexto.atividades, contexto.bloqueados);
  const totalDeAtividades = dias.reduce((soma, data) => soma + (ocupacao.get(data)?.atividades ?? 0), 0);
  return {
    ...contexto,
    dias,
    ocupacao,
    mediaDeAtividadesPorDia: dias.length > 0 ? totalDeAtividades / dias.length : 0,
  };
}

/** Passos 1 e 2 para o dia todo: o dia inteiro pela frente, sem atividade e sem bloqueio. */
function diasInteirosLivres(pedido: PedidoEncaixe, plano: Plano): Candidato[] {
  return diasDoPedido(pedido, plano)
    .filter((data) => !turnoJaComecou(data, "manha", plano.agora, plano.viagem.fuso))
    .filter((data) => diaEstaLivre(plano.ocupacao.get(data)))
    .map((data) => ({ data, turno: null, dentroDoRitmo: true, pontos: pontosDoDia(plano, data) }));
}

/** Passos 1 a 3: turnos que ainda não começaram, com vaga, e no turno do horário se houver um. */
function turnosComVaga(pedido: PedidoEncaixe, vagasNecessarias: number, plano: Plano): Candidato[] {
  const turnosPossiveis = pedido.horario ? [turnoDoHorario(pedido.horario)] : (pedido.turnosPossiveis ?? TURNOS);

  const candidatos: Candidato[] = [];
  for (const data of diasDoPedido(pedido, plano)) {
    const dia = plano.ocupacao.get(data);
    for (const turno of turnosPossiveis) {
      if (turnoJaComecou(data, turno, plano.agora, plano.viagem.fuso)) continue;
      if (vagasLivres(dia, turno) < vagasNecessarias) continue;

      candidatos.push({
        data,
        turno,
        dentroDoRitmo: respeitaRitmo(dia, turno, plano.viagem.ritmo),
        pontos: pontosDoDia(plano, data) + pontosDoTurno(pedido, dia, turno),
      });
    }
  }
  return candidatos;
}

/** Os dias das férias em que o pedido pode entrar: todos, ou só os que ele pede. */
function diasDoPedido(pedido: PedidoEncaixe, plano: Plano): string[] {
  const { diasPossiveis } = pedido;
  return diasPossiveis ? plano.dias.filter((data) => diasPossiveis.includes(data)) : plano.dias;
}

/**
 * Passos 4 a 6: prefere quem fica dentro do ritmo; entre eles, a maior pontuação.
 * Os candidatos chegam em ordem de data e turno, então no empate fica o mais cedo.
 * Sem candidato, devolve undefined (vai para "Se der tempo").
 */
function escolherMelhor(candidatos: Candidato[]): Candidato | undefined {
  const dentroDoRitmo = candidatos.filter((candidato) => candidato.dentroDoRitmo);
  const grupo = dentroDoRitmo.length > 0 ? dentroDoRitmo : candidatos;

  let melhor: Candidato | undefined;
  for (const candidato of grupo) {
    if (!melhor || candidato.pontos > melhor.pontos) melhor = candidato;
  }
  return melhor;
}

/** Espalha as atividades pelas férias e dá um respiro depois de um dia todo. */
function pontosDoDia(plano: Plano, data: string): number {
  let pontos = 0;
  const atividadesNoDia = plano.ocupacao.get(data)?.atividades ?? 0;
  if (atividadesNoDia < plano.mediaDeAtividadesPorDia) pontos += PONTOS.diaAbaixoDaMedia;
  if (plano.ocupacao.get(somarDias(data, -1))?.diaTodo) pontos += PONTOS.depoisDeDiaTodo;
  return pontos;
}

/** Prefere o turno que a pessoa escolheu, o da categoria e o turno que ainda está vazio. */
function pontosDoTurno(pedido: PedidoEncaixe, dia: OcupacaoDia | undefined, turno: Turno): number {
  let pontos = 0;
  if (pedido.turnoPreferido === turno) pontos += PONTOS.turnoPreferido;
  if (pedido.categoria && TURNO_DA_CATEGORIA[pedido.categoria] === turno) {
    pontos += PONTOS.combinaComCategoria;
  }
  if (!dia?.temAtividade[turno]) pontos += PONTOS.turnoVazio;
  return pontos;
}
