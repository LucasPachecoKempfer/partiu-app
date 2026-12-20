import { diaDaSemanaCurto, numeroDoDia } from "./datas";
import type { PedidoEncaixe } from "./encaixe";
import { cartaoFicouParaTras } from "./ficou-para-tras";
import { fraseDoLugar } from "./lugar-da-atividade";
import type { AtividadeNoPlano, TurnoBloqueado, ViagemNoPlano } from "./plano";
import type { ProgramaParaRascunho } from "./rascunho";
import { criarReservaDeLugares, programaComoAtividade, type LugarSugerido } from "./reserva-de-lugares";
import { listaSeDerTempo } from "./se-der-tempo";
import { TURNO_NA_FRASE, type Categoria, type Gosto, type Prioridade } from "./tipos";

/**
 * As Sugestões para você do Início (prancha 03). Sem IA (decidido pelo Lucas em 11/12/2026),
 * elas vêm do que a própria pessoa guardou (o que ficou para trás e os itens do Se der tempo) e
 * dos programas do catálogo do destino, cada um no lugar que o Partiu encaixa.
 */

type AtividadeSugerivel = AtividadeNoPlano & { prioridade?: Prioridade; sugestao_id?: string | null };

/** O que a lista precisa saber de um programa do catálogo ou de uma ideia genérica. */
export type ProgramaSugerivel = ProgramaParaRascunho & { categoria: Categoria };

export type { LugarSugerido };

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
    const reserva = reservarLugar(programaComoAtividade(programa), pedidoDoPrograma(programa));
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
 * Os programas que não viraram nenhuma atividade (nem uma descartada) e que não foram
 * dispensados, com os que combinam com mais gostos da viagem na frente. No empate, fica a ordem
 * do catálogo.
 *
 * Contar as descartadas é de propósito: a pessoa já decidiu sobre o programa, e ele não volta
 * sozinho nas sugestões. Pedido pelo nome ao assistente, o descartado volta, porque ali quem pede
 * é ela (`responderAoProgramaPedido`, em conversa.ts, só confere `estaNoPlano`, que ignora as
 * descartadas).
 */
export function programasParaSugerir<P extends ProgramaSugerivel>(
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
export function pedidoDoPrograma(programa: ProgramaSugerivel): PedidoEncaixe {
  return { duracao: programa.duracao, categoria: programa.categoria, turnosPossiveis: programa.turnos };
}

/** A ordem do Se der tempo, com a prioridade alta na frente (o sort mantém o resto na ordem). */
function altaPrimeiro<T extends AtividadeSugerivel>(atividades: T[]): T[] {
  const peso = (atividade: T) => (atividade.prioridade === "alta" ? 1 : 0);
  return [...atividades].sort((primeira, segunda) => peso(segunda) - peso(primeira));
}
