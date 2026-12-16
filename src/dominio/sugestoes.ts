import { diaDaSemanaCurto, numeroDoDia } from "./datas";
import { encaixar, type PedidoEncaixe } from "./encaixe";
import { cartaoFicouParaTras } from "./ficou-para-tras";
import { fraseDoLugar } from "./lugar-da-atividade";
import {
  diaEstaLivre,
  montarOcupacao,
  respeitaRitmo,
  type AtividadeNoPlano,
  type TurnoBloqueado,
  type ViagemNoPlano,
} from "./plano";
import type { ProgramaParaRascunho } from "./rascunho";
import { listaSeDerTempo } from "./se-der-tempo";
import { TURNO_NA_FRASE, type Categoria, type Gosto, type Prioridade, type Turno } from "./tipos";

/**
 * As Sugestões para você do Início (prancha 03). Sem IA (decidido pelo Lucas em 11/12/2026),
 * elas vêm do que a própria pessoa guardou (o que ficou para trás e os itens do Se der tempo) e
 * dos programas do catálogo do destino, cada um no lugar que o Partiu encaixa.
 */

type AtividadeSugerivel = AtividadeNoPlano & { prioridade?: Prioridade; sugestao_id?: string | null };

/** O que a lista precisa saber de um programa do catálogo ou de uma ideia genérica. */
export type ProgramaSugerivel = ProgramaParaRascunho & { categoria: Categoria };

/** Um dia e um turno; turno null quando a sugestão é de dia todo. */
export type LugarSugerido = { data: string; turno: Turno | null };

/** Uma atividade que a pessoa já tinha: o que ficou para trás ou um item do Se der tempo. */
export type Sugestao<T> = {
  atividade: T;
  lugar: LugarSugerido;
  origem: "ficou_para_tras" | "se_der_tempo";
  /** Nada marcado no turno (ou no dia, no dia todo): a frase diz "que está livre". */
  livre: boolean;
};

/** Um programa do catálogo que ainda não está no plano. */
export type SugestaoDoCatalogo<P> = {
  programa: P;
  lugar: LugarSugerido;
  origem: "catalogo";
  livre: boolean;
};

export type SugestaoParaVoce<T, P> = Sugestao<T> | SugestaoDoCatalogo<P>;

/**
 * Quantos programas do catálogo a lista traz de cada vez, como o "1 de 8" da prancha. Cada
 * "Agora não" ou Adicionar abre lugar para o próximo.
 */
export const MAXIMO_DO_CATALOGO = 8;

/** Os programas para oferecer, na ordem em que entram: os do destino, depois as ideias genéricas. */
type Catalogo<P> = { programas: readonly P[]; gostos: readonly Gosto[] };

/**
 * O que ficou para trás vem antes, depois o Se der tempo, com a prioridade alta na frente, e no
 * fim os programas do catálogo. Cada sugestão reserva o lugar dela antes de calcular a próxima,
 * para duas não disputarem a mesma tarde. Os dispensados com "Agora não" (pelo id da atividade
 * ou do programa) ficam de fora, e quem não cabe em nenhum turno das férias dentro do ritmo também.
 */
export function sugestoesDoPlano<T extends AtividadeSugerivel, P extends ProgramaSugerivel = never>(
  contexto: {
    viagem: ViagemNoPlano;
    atividades: readonly T[];
    bloqueados: readonly TurnoBloqueado[];
    agora: Date;
  },
  dispensadas: ReadonlySet<string> = new Set(),
  catalogo: Catalogo<P> = { programas: [], gostos: [] },
): SugestaoParaVoce<T, P>[] {
  const reservarLugar = criarReservaDeLugares(contexto);

  const sugestoes: SugestaoParaVoce<T, P>[] = [];
  for (const { atividade, origem } of atividadesParaSugerir(contexto)) {
    if (dispensadas.has(atividade.id)) continue;
    const reserva = reservarLugar(atividade, pedidoDaAtividade(atividade));
    if (reserva) sugestoes.push({ atividade, origem, ...reserva });
  }

  let doCatalogo = 0;
  for (const programa of programasParaSugerir(catalogo, contexto.atividades, dispensadas)) {
    if (doCatalogo === MAXIMO_DO_CATALOGO) break;
    const reserva = reservarLugar(comoAtividade(programa), pedidoDoPrograma(programa));
    if (!reserva) continue;
    sugestoes.push({ programa, origem: "catalogo", ...reserva });
    doCatalogo += 1;
  }
  return sugestoes;
}

/** A id da atividade ou do programa: a chave da sugestão na lista e no "Agora não". */
export function idDaSugestao(sugestao: SugestaoParaVoce<{ id: string }, { id: string }>): string {
  return sugestao.origem === "catalogo" ? sugestao.programa.id : sugestao.atividade.id;
}

/** "Entraria na sexta, 11, à noite, que está livre.", do cartão grande. */
export function fraseDaSugestao(sugestao: { lugar: LugarSugerido; livre: boolean }): string {
  return `Entraria ${fraseDoLugar(sugestao.lugar)}${sugestao.livre ? ", que está livre" : ""}.`;
}

/** "Sábado, 26, à noite", das sugestões menores. */
export function quandoDaSugestao(lugar: LugarSugerido): string {
  const quando = lugar.turno ? TURNO_NA_FRASE[lugar.turno] : "o dia todo";
  return `${diaDaSemanaCurto(lugar.data)}, ${numeroDoDia(lugar.data)}, ${quando}`;
}

function atividadesParaSugerir<T extends AtividadeSugerivel>(contexto: {
  viagem: ViagemNoPlano;
  atividades: readonly T[];
  agora: Date;
}) {
  const { viagem, atividades, agora } = contexto;
  return [
    ...cartaoFicouParaTras(atividades, viagem, agora).map((atividade) => ({
      atividade,
      origem: "ficou_para_tras" as const,
    })),
    ...altaPrimeiro(listaSeDerTempo(atividades)).map((atividade) => ({
      atividade,
      origem: "se_der_tempo" as const,
    })),
  ];
}

/**
 * Os programas que ainda não estão no plano (nenhuma atividade veio deles) nem foram
 * dispensados, com os que combinam com mais gostos da viagem na frente. No empate, fica a
 * ordem do catálogo.
 */
function programasParaSugerir<P extends ProgramaSugerivel>(
  catalogo: Catalogo<P>,
  atividades: readonly AtividadeSugerivel[],
  dispensadas: ReadonlySet<string>,
): P[] {
  const noPlano = new Set(atividades.map((atividade) => atividade.sugestao_id));
  const gostosEmComum = (programa: P) => programa.gostos.filter((gosto) => catalogo.gostos.includes(gosto)).length;
  return catalogo.programas
    .filter((programa) => !noPlano.has(programa.id) && !dispensadas.has(programa.id))
    .sort((primeiro, segundo) => gostosEmComum(segundo) - gostosEmComum(primeiro));
}

/**
 * Quem pede um lugar ganha o que o encaixe acha, se couber no ritmo, e o lugar fica reservado
 * para os próximos pedidos. Devolve null quando não há lugar.
 */
function criarReservaDeLugares(contexto: {
  viagem: ViagemNoPlano;
  atividades: readonly AtividadeNoPlano[];
  bloqueados: readonly TurnoBloqueado[];
  agora: Date;
}) {
  const { viagem, atividades, bloqueados, agora } = contexto;
  const reservas: AtividadeNoPlano[] = [];

  return function reservarLugar(
    quemPede: AtividadeNoPlano,
    pedido: PedidoEncaixe,
  ): { lugar: LugarSugerido; livre: boolean } | null {
    const noPlano = [...atividades, ...reservas];
    const lugar = encaixar(pedido, { viagem, atividades: noPlano, bloqueados, agora });
    if (!lugar || !cabeNoRitmo(lugar, noPlano, bloqueados, viagem)) return null;

    const livre = lugarEstaLivre(lugar, noPlano, bloqueados);
    reservas.push({ ...quemPede, data: lugar.data, turno: lugar.turno, estado: "planejada" });
    return { lugar, livre };
  };
}

/**
 * O encaixe parte do que o item já tem: duração, categoria, horário e o turno que a pessoa
 * tinha escolhido (o preferido, no Se der tempo; o de antes, no que ficou para trás).
 */
function pedidoDaAtividade(atividade: AtividadeNoPlano): PedidoEncaixe {
  return {
    duracao: atividade.duracao,
    categoria: atividade.categoria,
    horario: atividade.horario,
    turnoPreferido: atividade.turno ?? atividade.turno_preferido,
  };
}

/**
 * Um programa só entra nos turnos em que faz sentido. O horário típico não vai no pedido: ele
 * prenderia o programa a um turno só, e um museu que abre às 10h também serve à tarde.
 */
function pedidoDoPrograma(programa: ProgramaSugerivel): PedidoEncaixe {
  return { duracao: programa.duracao, categoria: programa.categoria, turnosPossiveis: programa.turnos };
}

/** O programa como a reserva de lugares o vê: uma atividade planejada, ainda sem lugar. */
function comoAtividade(programa: ProgramaSugerivel): AtividadeNoPlano {
  return { id: programa.id, duracao: programa.duracao, categoria: programa.categoria, estado: "planejada" };
}

function lugarEstaLivre(
  lugar: LugarSugerido,
  atividades: readonly AtividadeNoPlano[],
  bloqueados: readonly TurnoBloqueado[],
): boolean {
  const dia = montarOcupacao(atividades, bloqueados).get(lugar.data);
  return lugar.turno ? !dia?.temAtividade[lugar.turno] : diaEstaLivre(dia);
}

/**
 * Sem lugar dentro do ritmo, o encaixe ainda devolve um turno que estoura o teto do dia (na
 * gaveta, a pessoa pediu e vê o aviso). Uma sugestão que ninguém pediu não passa do ritmo.
 * O dia todo só entra em dia inteiro livre, que sempre cabe.
 */
function cabeNoRitmo(
  lugar: LugarSugerido,
  atividades: readonly AtividadeNoPlano[],
  bloqueados: readonly TurnoBloqueado[],
  viagem: ViagemNoPlano,
): boolean {
  if (!lugar.turno) return true;
  const dia = montarOcupacao(atividades, bloqueados).get(lugar.data);
  return respeitaRitmo(dia, lugar.turno, viagem.ritmo);
}

/** A ordem do Se der tempo, com a prioridade alta na frente (o sort mantém o resto na ordem). */
function altaPrimeiro<T extends AtividadeSugerivel>(atividades: T[]): T[] {
  const peso = (atividade: T) => (atividade.prioridade === "alta" ? 1 : 0);
  return [...atividades].sort((primeira, segunda) => peso(segunda) - peso(primeira));
}
