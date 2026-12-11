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
import { listaSeDerTempo } from "./se-der-tempo";
import { TURNO_NA_FRASE, type Prioridade, type Turno } from "./tipos";

/**
 * As Sugestões para você do Início (prancha 03). Sem IA (decidido pelo Lucas em 11/12/2026),
 * elas vêm do que a própria pessoa guardou: o que ficou para trás e os itens do Se der tempo,
 * cada um no lugar que o Partiu encaixa. As sugestões da IA (etapa 3) entram na mesma lista.
 */

type AtividadeSugerivel = AtividadeNoPlano & { prioridade?: Prioridade };

/** Um dia e um turno; turno null quando a sugestão é de dia todo. */
export type LugarSugerido = { data: string; turno: Turno | null };

export type Sugestao<T> = {
  atividade: T;
  lugar: LugarSugerido;
  origem: "ficou_para_tras" | "se_der_tempo";
  /** Nada marcado no turno (ou no dia, no dia todo): a frase diz "que está livre". */
  livre: boolean;
};

/**
 * O que ficou para trás vem antes, depois o Se der tempo, com a prioridade alta na frente.
 * Cada sugestão reserva o lugar dela antes de calcular a próxima, para duas não disputarem a
 * mesma tarde. Os dispensados com "Agora não" (pelo id) ficam de fora, e quem não cabe em
 * nenhum turno das férias dentro do ritmo também.
 */
export function sugestoesDoPlano<T extends AtividadeSugerivel>(
  contexto: {
    viagem: ViagemNoPlano;
    atividades: readonly T[];
    bloqueados: readonly TurnoBloqueado[];
    agora: Date;
  },
  dispensadas: ReadonlySet<string> = new Set(),
): Sugestao<T>[] {
  const { viagem, atividades, bloqueados, agora } = contexto;
  const candidatas = [
    ...cartaoFicouParaTras(atividades, viagem, agora).map((atividade) => ({
      atividade,
      origem: "ficou_para_tras" as const,
    })),
    ...altaPrimeiro(listaSeDerTempo(atividades)).map((atividade) => ({
      atividade,
      origem: "se_der_tempo" as const,
    })),
  ].filter(({ atividade }) => !dispensadas.has(atividade.id));

  const reservas: AtividadeNoPlano[] = [];
  const sugestoes: Sugestao<T>[] = [];
  for (const { atividade, origem } of candidatas) {
    const noPlano = [...atividades, ...reservas];
    const lugar = encaixar(pedidoDaAtividade(atividade), { viagem, atividades: noPlano, bloqueados, agora });
    if (!lugar || !cabeNoRitmo(lugar, noPlano, bloqueados, viagem)) continue;

    sugestoes.push({ atividade, lugar, origem, livre: lugarEstaLivre(lugar, noPlano, bloqueados) });
    reservas.push({ ...atividade, data: lugar.data, turno: lugar.turno, estado: "planejada" });
  }
  return sugestoes;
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
