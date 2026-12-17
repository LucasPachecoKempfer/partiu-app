import { diasEntre, nomeDoDia, somarDias } from "./datas";
import type { FiltroDoPedido, PrecoPedido } from "./pedido-livre";
import type { Categoria, Gosto, Turno } from "./tipos";

/**
 * O pedido livre que as palavras-chave não entendem vai para uma IA gratuita (o Groq), que só o
 * traduz para o mesmo filtro dos botões (docs/plano-etapa-3.md, "Pedidos livres com o Groq").
 * Aqui ficam as regras puras dessa tradução: o que vai para a IA e como a resposta volta a ser
 * um filtro. Quem fala com a IA é src/servidor/assistente/tradutor.ts.
 *
 * A IA só escolhe entre valores que nós damos: os dias das férias, os turnos, os tipos, os preços
 * e os nomes dos programas do catálogo. Ela nunca cria nem nomeia lugar.
 */

/** Os tipos que a IA pode escolher, e o que cada um quer dizer no filtro. */
export const TIPOS_PARA_A_IA = {
  praia: { categoria: "ar_livre", gosto: "praia" },
  trilha: { categoria: "ar_livre", gosto: "trilha" },
  parque: { categoria: "ar_livre", gosto: "parques" },
  ar_livre: { categoria: "ar_livre", gosto: null },
  cultura: { categoria: "cultura", gosto: "museus" },
  vida_noturna: { categoria: "comida_festa", gosto: "vida_noturna" },
  comer_bem: { categoria: "comida_festa", gosto: "comer_bem" },
  descanso: { categoria: "descanso", gosto: null },
  compras: { categoria: null, gosto: "compras" },
} as const satisfies Record<string, { categoria: Categoria | null; gosto: Gosto | null }>;

export type TipoParaAIa = keyof typeof TIPOS_PARA_A_IA;

/** O que a pessoa não disse. */
export const TANTO_FAZ = "tanto_faz";
/** Quando a pessoa não pediu um programa pelo nome. */
export const NENHUM_PROGRAMA = "nenhum";

/**
 * Até um mês de dias e 80 programas: o bastante para os pedidos ("sexta", "dia 28") e pouco para
 * caber folgado no limite de tokens por minuto do plano grátis.
 */
export const DIAS_PARA_A_IA = 31;
export const PROGRAMAS_PARA_A_IA = 80;
/** Um pedido fala de um dia, de um fim de semana, no máximo de uma semana. */
export const DIAS_POR_RESPOSTA = 7;

export type DiaParaAIa = { data: string; nome: string };

/** Tudo o que vai para a IA além da frase. Sem plano, sem nome, sem e-mail, sem id da pessoa. */
export type OpcoesParaAIa = {
  hoje: DiaParaAIa;
  /** Os dias das férias que ainda vêm, a partir de hoje (ou da ida, antes das férias). */
  dias: readonly DiaParaAIa[];
  programas: readonly { id: string; titulo: string }[];
};

/** A resposta da IA, já conferida pelo esquema (src/esquemas/pedido-livre.ts). */
export type RespostaDaIa = {
  dias: readonly string[];
  turno: Turno | typeof TANTO_FAZ;
  tipo: TipoParaAIa | typeof TANTO_FAZ;
  preco: PrecoPedido | typeof TANTO_FAZ;
  programa: string;
};

export function opcoesParaAIa(
  viagem: { data_inicio: string; data_fim: string },
  hoje: string,
  programas: readonly { id: string; titulo: string }[],
): OpcoesParaAIa {
  const primeiro = hoje > viagem.data_inicio ? hoje : viagem.data_inicio;
  const pelaFrente = primeiro > viagem.data_fim ? [] : diasEntre(primeiro, viagem.data_fim);
  return {
    hoje: comNome(hoje),
    dias: pelaFrente.slice(0, DIAS_PARA_A_IA).map(comNome),
    programas: semTitulosRepetidos(programas).slice(0, PROGRAMAS_PARA_A_IA),
  };
}

function comNome(data: string): DiaParaAIa {
  return { data, nome: nomeDoDia(data) };
}

/** A IA responde pelo nome: dois programas com o mesmo nome não teriam como ser distinguidos. */
function semTitulosRepetidos<P extends { titulo: string }>(programas: readonly P[]): P[] {
  const vistos = new Set<string>();
  return programas.filter((programa) => {
    if (vistos.has(programa.titulo)) return false;
    vistos.add(programa.titulo);
    return true;
  });
}

/**
 * As instruções da IA. Os valores aceitos já vão no esquema da resposta; aqui vai o que ela
 * precisa para escolher: o dia de hoje e o dia da semana de cada data. "Hoje" e "amanhã" vão
 * escritos ao lado da data porque, sem isso, o modelo às vezes punha "amanhã" no dia de hoje.
 */
export function instrucoesParaAIa(opcoes: OpcoesParaAIa): string {
  const amanha = somarDias(opcoes.hoje.data, 1);
  const dias = opcoes.dias.map((dia) => `${dia.data} (${nomeNaLista(dia, opcoes.hoje.data, amanha)})`).join(", ");
  return [
    "Você traduz pedidos de programas de férias, escritos em português, para um filtro em JSON.",
    "Responda só com o JSON do esquema. Não invente lugares nem valores fora do esquema.",
    `Hoje é ${opcoes.hoje.nome}, ${opcoes.hoje.data}. Amanhã é ${nomeDoDia(amanha)}, ${amanha}.`,
    `Os dias das férias que ainda vêm são: ${dias}.`,
    `dias: as datas que a pessoa pediu ("amanhã", "sexta", "fim de semana", "dia 28"); lista vazia se ela não falou de dia.`,
    "turno: manha, tarde ou noite, se ela disse; senão tanto_faz.",
    "tipo: praia; trilha (também cachoeira e caminhada); parque; ar_livre (outra coisa ao ar livre); " +
      "cultura (museu, exposição, história); vida_noturna (bar, show, samba, balada); comer_bem (restaurante, comida); " +
      "descanso; compras; ou tanto_faz.",
    "preco: de_graca, barato (até R$ 30) ou tanto_faz.",
    "programa: o nome exato do programa da lista quando a frase fala da coisa própria dele, mesmo sem o nome inteiro " +
      `("ver o pôr do sol" pede um programa de pôr do sol, "comer ostras" pede o das ostras). ` +
      `Quando ela pede um tipo de programa ("um museu", "uma praia", "um restaurante"), ${NENHUM_PROGRAMA}.`,
  ].join("\n");
}

function nomeNaLista(dia: DiaParaAIa, hoje: string, amanha: string): string {
  if (dia.data === hoje) return `${dia.nome}, hoje`;
  if (dia.data === amanha) return `${dia.nome}, amanhã`;
  return dia.nome;
}

/** O filtro da resposta da IA, ou null se ela não achou nada no pedido. */
export function filtroDaRespostaDaIa(resposta: RespostaDaIa, opcoes: OpcoesParaAIa): FiltroDoPedido | null {
  const tipo = resposta.tipo === TANTO_FAZ ? null : TIPOS_PARA_A_IA[resposta.tipo];
  const filtro: FiltroDoPedido = {
    dias: resposta.dias.length > 0 ? [...new Set(resposta.dias)].sort() : null,
    turno: resposta.turno === TANTO_FAZ ? null : resposta.turno,
    categoria: tipo?.categoria ?? null,
    gosto: tipo?.gosto ?? null,
    preco: resposta.preco === TANTO_FAZ ? null : resposta.preco,
    programaId: opcoes.programas.find((programa) => programa.titulo === resposta.programa)?.id ?? null,
  };
  const entendeuAlgo = Object.values(filtro).some((valor) => valor !== null);
  return entendeuAlgo ? filtro : null;
}
