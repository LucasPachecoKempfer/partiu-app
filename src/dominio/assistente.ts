import { diaDaSemanaCurto, numeroDoDia, somarDias } from "./datas";
import { encaixar } from "./encaixe";
import { diaCorrente } from "./ficou-para-tras";
import { diasQueAindaDaoParaMarcar } from "./lugar-da-atividade";
import type { FiltroDoPedido } from "./pedido-livre";
import {
  contaNoPlano,
  montarOcupacao,
  respeitaRitmo,
  turnoJaComecou,
  vagasLivres,
  VAGAS_DA_DURACAO,
  VAGAS_POR_TURNO,
  type AtividadeNoPlano,
  type OcupacaoDia,
  type TurnoBloqueado,
  type ViagemNoPlano,
} from "./plano";
import { cabeNoRitmo, type LugarSugerido } from "./reserva-de-lugares";
import { contagemDasFerias } from "./semana";
import { pedidoDoPrograma, programasParaSugerir, type ProgramaSugerivel } from "./sugestoes";
import { TURNO_NA_FRASE, TURNOS, type FaixaDePreco, type Gosto, type Turno } from "./tipos";

/**
 * As respostas do assistente por regras (docs/plano-etapa-3.md): o que dá para sugerir, onde
 * cabe e como dizer. Funções puras: a conversa (src/dominio/conversa.ts) monta as mensagens com
 * elas, e nada entra no plano antes de a pessoa tocar em Adicionar.
 */

/** O que o assistente precisa saber de uma atividade do plano. */
export type AtividadeDoAssistente = AtividadeNoPlano & {
  titulo: string;
  ao_ar_livre?: boolean;
  sugestao_id?: string | null;
};

/**
 * O que o assistente precisa saber de um programa do catálogo ou de uma ideia genérica. Só o
 * programa do destino tem `local`: o texto livre usa isso para separar lugares de ideias.
 */
export type ProgramaDoAssistente = ProgramaSugerivel & {
  titulo: string;
  preco: FaixaDePreco;
  ao_ar_livre: boolean;
  local?: string;
};

export type ContextoDoAssistente<T extends AtividadeDoAssistente> = {
  viagem: ViagemNoPlano;
  atividades: readonly T[];
  bloqueados: readonly TurnoBloqueado[];
  agora: Date;
};

/** Os programas do destino e as ideias genéricas, os gostos da viagem e os dispensados com Agora não. */
export type CatalogoDoAssistente<P extends ProgramaDoAssistente> = {
  programas: readonly P[];
  gostos: readonly Gosto[];
  dispensados: ReadonlySet<string>;
};

/** Um programa e onde ele entraria. As opções de uma resposta são alternativas para o mesmo pedido. */
export type OpcaoDePrograma<P> = { programa: P; lugar: LugarSugerido };

/** Quantos programas uma resposta mostra de cada vez, como na prancha 03. */
export const OPCOES_POR_RESPOSTA = 3;

/** Um dia que ainda tem turno livre: sem nada marcado, sem bloqueio e dentro do ritmo. */
export type DiaComTurnoLivre = { data: string; turnos: Turno[] };

/**
 * Os programas que atendem ao pedido, cada um no lugar que o encaixe acha. São alternativas (a
 * pessoa escolhe uma), então cada um é encaixado no plano de agora, sem reservar lugar para os
 * outros. `jaMostrados` pula os da resposta anterior, para o "Mostrar outros".
 */
export function opcoesParaOPedido<T extends AtividadeDoAssistente, P extends ProgramaDoAssistente>(
  filtro: FiltroDoPedido,
  contexto: ContextoDoAssistente<T>,
  catalogo: CatalogoDoAssistente<P>,
  jaMostrados: ReadonlySet<string> = new Set(),
): OpcaoDePrograma<P>[] {
  const opcoes: OpcaoDePrograma<P>[] = [];
  for (const programa of programasDoPedido(filtro, contexto, catalogo, jaMostrados)) {
    if (opcoes.length === OPCOES_POR_RESPOSTA) break;
    const lugar = lugarParaOPrograma(programa, filtro, contexto);
    if (lugar) opcoes.push({ programa, lugar });
  }
  return opcoes;
}

/**
 * Onde o programa entra, respeitando o dia e o turno pedidos. Sem dia pedido, fica dentro do
 * ritmo, como as Sugestões para você; com dia pedido, a pessoa escolheu, e a resposta avisa
 * quando o dia passa do ritmo. Também serve para conferir o lugar de novo na hora do Adicionar,
 * porque o plano pode ter mudado desde a resposta.
 */
export function lugarParaOPrograma(
  programa: ProgramaSugerivel,
  filtro: Pick<FiltroDoPedido, "dias" | "turno">,
  contexto: ContextoDoAssistente<AtividadeDoAssistente>,
): LugarSugerido | null {
  // Um programa de dia todo não cabe num pedido de um turno.
  if (filtro.turno && programa.duracao === "dia_todo") return null;
  const pedido = {
    ...pedidoDoPrograma(programa),
    turnosPossiveis: filtro.turno ? programa.turnos.filter((turno) => turno === filtro.turno) : programa.turnos,
    diasPossiveis: filtro.dias ?? undefined,
  };
  const lugar = encaixar(pedido, contexto);
  if (!lugar) return null;
  if (filtro.dias === null && !cabeNoRitmo(lugar, contexto.atividades, contexto.bloqueados, contexto.viagem)) {
    return null;
  }
  return lugar;
}

/**
 * Os programas candidatos, na ordem de preferência: pelo nome, quando a pessoa pediu um; senão,
 * os que ainda não estão no plano nem foram dispensados e combinam com o tipo e o preço, com o
 * gosto do pedido e depois os da viagem na frente.
 */
function programasDoPedido<P extends ProgramaDoAssistente>(
  filtro: FiltroDoPedido,
  contexto: ContextoDoAssistente<AtividadeDoAssistente>,
  catalogo: CatalogoDoAssistente<P>,
  jaMostrados: ReadonlySet<string>,
): P[] {
  if (filtro.programaId) {
    const pedido = catalogo.programas.find((programa) => programa.id === filtro.programaId);
    return pedido && !estaNoPlano(pedido, contexto.atividades) ? [pedido] : [];
  }
  const pular = new Set([...catalogo.dispensados, ...jaMostrados]);
  const gostos = filtro.gosto ? [filtro.gosto] : catalogo.gostos;
  return programasParaSugerir({ programas: catalogo.programas, gostos }, contexto.atividades, pular).filter(
    (programa) => combinaComOFiltro(programa, filtro),
  );
}

function combinaComOFiltro(programa: ProgramaDoAssistente, filtro: FiltroDoPedido): boolean {
  if (filtro.categoria && programa.categoria !== filtro.categoria) return false;
  if (filtro.preco === "de_graca") return programa.preco === "de_graca";
  if (filtro.preco === "barato") return programa.preco === "de_graca" || programa.preco === "ate_30";
  return true;
}

/** Alguma atividade do plano veio deste programa. */
export function estaNoPlano(programa: { id: string }, atividades: readonly AtividadeDoAssistente[]): boolean {
  return atividades.some((atividade) => atividade.sugestao_id === programa.id && contaNoPlano(atividade));
}

/**
 * A primeira mensagem da conversa, pelo momento da viagem: a contagem antes das férias e, durante
 * elas, o turno livre de hoje ("Hoje à tarde está livre. Quer uma ideia?").
 */
export function aberturaDaConversa(contexto: ContextoDoAssistente<AtividadeDoAssistente>): string {
  const { viagem, agora } = contexto;
  const hoje = diaCorrente(agora, viagem.fuso);
  if (hoje > viagem.data_fim) return "As férias acabaram. Quando planejar as próximas, eu ajudo a montar os dias.";

  const dias = diasComTurnoLivre(contexto);
  if (hoje < viagem.data_inicio) {
    const contagem = contagemDasFerias(viagem, hoje);
    return dias.length > 0
      ? `${contagem}. Posso sugerir programas para os turnos livres.`
      : `${contagem}, e os dias já estão planejados.`;
  }

  const turnoLivreDeHoje = dias.find((dia) => dia.data === hoje)?.turnos[0];
  if (turnoLivreDeHoje) return `Hoje ${TURNO_NA_FRASE[turnoLivreDeHoje]} está livre. Quer uma ideia?`;
  if (dias.length === 0) return "Os dias estão planejados até a volta. Se quiser mudar algo, é só pedir.";
  // À noite, os turnos de hoje já começaram: "planejado" seria mentira com tudo livre.
  return turnoJaComecou(hoje, "noite", agora, viagem.fuso)
    ? "O dia de hoje já está no fim. Quer olhar os próximos dias?"
    : "Hoje já está planejado. Quer olhar os próximos dias?";
}

/**
 * Os dias pela frente com turno livre: sem atividade, sem bloqueio, que ainda não começou e sem
 * passar do ritmo. É o "O que falta planejar?" e a lista de dias do "Quero algo para…".
 */
export function diasComTurnoLivre(contexto: ContextoDoAssistente<AtividadeDoAssistente>): DiaComTurnoLivre[] {
  const { viagem, agora } = contexto;
  const ocupacao = montarOcupacao(contexto.atividades, contexto.bloqueados);
  return diasQueAindaDaoParaMarcar(viagem, agora)
    .map((data) => ({ data, turnos: turnosLivres(data, ocupacao.get(data), contexto) }))
    .filter((dia) => dia.turnos.length > 0);
}

function turnosLivres(
  data: string,
  dia: OcupacaoDia | undefined,
  contexto: ContextoDoAssistente<AtividadeDoAssistente>,
): Turno[] {
  return turnosVazios(data, dia, contexto).filter((turno) => respeitaRitmo(dia, turno, contexto.viagem.ritmo));
}

/**
 * Os turnos de um dia sem nada marcado e sem bloqueio, que ainda não começaram. É onde dá para
 * "deixar um turno livre", com ou sem ritmo.
 */
export function turnosParaDeixarLivre(
  data: string,
  contexto: ContextoDoAssistente<AtividadeDoAssistente>,
): Turno[] {
  const dia = montarOcupacao(contexto.atividades, contexto.bloqueados).get(data);
  return turnosVazios(data, dia, contexto);
}

function turnosVazios(
  data: string,
  dia: OcupacaoDia | undefined,
  contexto: ContextoDoAssistente<AtividadeDoAssistente>,
): Turno[] {
  return TURNOS.filter(
    (turno) =>
      !turnoJaComecou(data, turno, contexto.agora, contexto.viagem.fuso) && vagasLivres(dia, turno) === VAGAS_POR_TURNO,
  );
}

/** Os dias pela frente em que dá para deixar algum turno livre. */
export function diasParaDeixarLivre(contexto: ContextoDoAssistente<AtividadeDoAssistente>): string[] {
  return diasQueAindaDaoParaMarcar(contexto.viagem, contexto.agora).filter(
    (data) => turnosParaDeixarLivre(data, contexto).length > 0,
  );
}

/** Um programa ao ar livre do plano e o programa coberto que pode entrar no lugar dele. */
export type TrocaParaChuva<T, P> = { atividade: T; programa: P };

/** Os programas ao ar livre planejados num turno que ainda não começou, para o "E se chover?". */
export function programasAoArLivre<T extends AtividadeDoAssistente>(
  data: string,
  contexto: ContextoDoAssistente<T>,
): (T & { turno: Turno })[] {
  return contexto.atividades.filter(
    (atividade): atividade is T & { turno: Turno } =>
      atividade.data === data &&
      Boolean(atividade.turno) &&
      atividade.ao_ar_livre === true &&
      atividade.estado === "planejada" &&
      contaNoPlano(atividade) &&
      !turnoJaComecou(data, atividade.turno as Turno, contexto.agora, contexto.viagem.fuso),
  );
}

/** Os dias pela frente com algum programa ao ar livre que ainda dá para trocar. */
export function diasComProgramaAoArLivre(contexto: ContextoDoAssistente<AtividadeDoAssistente>): string[] {
  return diasQueAindaDaoParaMarcar(contexto.viagem, contexto.agora).filter(
    (data) => programasAoArLivre(data, contexto).length > 0,
  );
}

/**
 * Para cada programa ao ar livre do dia, um coberto que faz sentido no mesmo turno, cabe no lugar
 * dele e ainda não está no plano, sem repetir. Quem não tem troca fica de fora.
 */
export function trocasParaChuva<T extends AtividadeDoAssistente, P extends ProgramaDoAssistente>(
  data: string,
  contexto: ContextoDoAssistente<T>,
  catalogo: CatalogoDoAssistente<P>,
): TrocaParaChuva<T, P>[] {
  const cobertos = programasParaSugerir(catalogo, contexto.atividades, catalogo.dispensados).filter(
    (programa) => !programa.ao_ar_livre && programa.duracao !== "dia_todo",
  );
  const usados = new Set<string>();
  const trocas: TrocaParaChuva<T, P>[] = [];
  for (const atividade of programasAoArLivre(data, contexto)) {
    const programa = cobertos.find(
      (coberto) =>
        coberto.turnos.includes(atividade.turno) &&
        !usados.has(coberto.id) &&
        cabeNaTroca({ ...atividade, data }, coberto, contexto),
    );
    if (!programa) continue;
    usados.add(programa.id);
    trocas.push({ atividade, programa });
  }
  return trocas;
}

/**
 * O programa que entra cabe no turno da atividade que sai? Valem as vagas livres do turno mais as
 * dela: um museu de turno todo não entra no lugar de um rapidinho se o turno tem mais coisa.
 */
export function cabeNaTroca(
  sai: AtividadeNoPlano & { data: string; turno: Turno },
  entra: ProgramaSugerivel,
  contexto: Pick<ContextoDoAssistente<AtividadeDoAssistente>, "atividades" | "bloqueados">,
): boolean {
  if (sai.duracao === "dia_todo" || entra.duracao === "dia_todo") return false;
  const dia = montarOcupacao(contexto.atividades, contexto.bloqueados).get(sai.data);
  const vagasDepoisDaSaida = vagasLivres(dia, sai.turno) + VAGAS_DA_DURACAO[sai.duracao];
  return VAGAS_DA_DURACAO[entra.duracao] <= vagasDepoisDaSaida;
}

/** "Hoje", "Amanhã" ou "Sáb, 26": o rótulo curto de um dia nos botões da conversa. */
export function rotuloDoDia(data: string, hoje: string): string {
  if (data === hoje) return "Hoje";
  if (data === somarDias(hoje, 1)) return "Amanhã";
  return `${diaDaSemanaCurto(data).slice(0, 3)}, ${numeroDoDia(data)}`;
}

/** "Hoje", "Amanhã" ou "Sábado, 26,": um dia que começa a frase, com a vírgula antes do verbo. */
export function diaNoComecoDaFrase(data: string, hoje: string): string {
  const dia = diaNaFrase(data, hoje);
  const comMaiuscula = dia.charAt(0).toUpperCase() + dia.slice(1);
  return dia.includes(",") ? `${comMaiuscula},` : comMaiuscula;
}

/** "hoje", "amanhã" ou "sábado, 26": um dia no meio de uma frase. */
export function diaNaFrase(data: string, hoje: string): string {
  if (data === hoje) return "hoje";
  if (data === somarDias(hoje, 1)) return "amanhã";
  return `${diaDaSemanaCurto(data).toLowerCase()}, ${numeroDoDia(data)}`;
}
