import { encaixar, type PedidoEncaixe } from "./encaixe";
import {
  diaEstaLivre,
  montarOcupacao,
  respeitaRitmo,
  type AtividadeNoPlano,
  type TurnoBloqueado,
  type ViagemNoPlano,
} from "./plano";
import type { Categoria, Duracao, Turno } from "./tipos";

/** Um dia e um turno; turno null quando a sugestão é de dia todo. */
export type LugarSugerido = { data: string; turno: Turno | null };

export type LugarReservado = {
  lugar: LugarSugerido;
  /** Nada marcado no turno (ou no dia, no dia todo): a frase diz "que está livre". */
  livre: boolean;
};

export type ContextoDaReserva = {
  viagem: ViagemNoPlano;
  atividades: readonly AtividadeNoPlano[];
  bloqueados: readonly TurnoBloqueado[];
  agora: Date;
};

/**
 * Quem pede um lugar ganha o que o encaixe acha e o lugar fica reservado para os próximos
 * pedidos, para duas sugestões da mesma lista não disputarem a mesma tarde. Devolve null quando
 * não há lugar.
 *
 * `respeitarRitmo` vale para o que ninguém pediu (as Sugestões para você): sem turno dentro do
 * ritmo, o encaixe ainda devolve um que estoura o teto do dia, e a reserva recusa. Quando a pessoa
 * pede um dia ao assistente, ela vê o aviso do ritmo e decide.
 */
export function criarReservaDeLugares(contexto: ContextoDaReserva, { respeitarRitmo = true } = {}) {
  const { viagem, atividades, bloqueados, agora } = contexto;
  const reservas: AtividadeNoPlano[] = [];

  return function reservarLugar(quemPede: AtividadeNoPlano, pedido: PedidoEncaixe): LugarReservado | null {
    const noPlano = [...atividades, ...reservas];
    const lugar = encaixar(pedido, { viagem, atividades: noPlano, bloqueados, agora });
    if (!lugar) return null;
    if (respeitarRitmo && !cabeNoRitmo(lugar, noPlano, bloqueados, viagem)) return null;

    const livre = lugarEstaLivre(lugar, noPlano, bloqueados);
    reservas.push({ ...quemPede, data: lugar.data, turno: lugar.turno, estado: "planejada" });
    return { lugar, livre };
  };
}

/** Um programa do catálogo como a reserva o vê: uma atividade planejada, ainda sem lugar. */
export function programaComoAtividade(programa: {
  id: string;
  duracao: Duracao;
  categoria: Categoria;
}): AtividadeNoPlano {
  return { id: programa.id, duracao: programa.duracao, categoria: programa.categoria, estado: "planejada" };
}

/** Pôr algo neste lugar mantém o dia dentro do ritmo? O dia todo só entra em dia livre, que sempre cabe. */
export function cabeNoRitmo(
  lugar: LugarSugerido,
  atividades: readonly AtividadeNoPlano[],
  bloqueados: readonly TurnoBloqueado[],
  viagem: ViagemNoPlano,
): boolean {
  if (!lugar.turno) return true;
  const dia = montarOcupacao(atividades, bloqueados).get(lugar.data);
  return respeitaRitmo(dia, lugar.turno, viagem.ritmo);
}

function lugarEstaLivre(
  lugar: LugarSugerido,
  atividades: readonly AtividadeNoPlano[],
  bloqueados: readonly TurnoBloqueado[],
): boolean {
  const dia = montarOcupacao(atividades, bloqueados).get(lugar.data);
  return lugar.turno ? !dia?.temAtividade[lugar.turno] : diaEstaLivre(dia);
}
