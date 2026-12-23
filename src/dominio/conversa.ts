import {
  type AtividadeDoAssistente,
  type CatalogoDoAssistente,
  type ContextoDoAssistente,
  type OpcaoDePrograma,
  type ProgramaDoAssistente,
  aberturaDaConversa,
  diaNaFrase,
  diasComProgramaAoArLivre,
  diasComTurnoLivre,
  diasParaDeixarLivre,
  diaNoComecoDaFrase,
  estaNoPlano,
  lugarParaOPrograma,
  opcoesParaOPedido,
  programasAoArLivre,
  rotuloDoDia,
  trocasParaChuva,
  turnosParaDeixarLivre,
} from "./assistente";
import { intervaloDeDatas } from "./datas";
import { diaCorrente } from "./ficou-para-tras";
import { fraseDoLugar, diasQueAindaDaoParaMarcar } from "./lugar-da-atividade";
import { entenderPedido, falaDeChuva, FILTRO_VAZIO, saoUmFimDeSemana, type FiltroDoPedido } from "./pedido-livre";
import { perguntaProativa, type PerguntaProativa } from "./perguntas-proativas";
import { cabeNoRitmo, type LugarSugerido } from "./reserva-de-lugares";
import { contaNoPlano } from "./plano";
import { ROTULO_TURNO, TURNO_NA_FRASE, type Categoria, type Turno } from "./tipos";

/**
 * A conversa por botões do assistente (docs/plano-etapa-3.md, "O assistente por regras"). Cada
 * botão é uma escolha, e cada escolha vira a próxima mensagem do assistente, montada na hora a
 * partir do plano e do catálogo. A conversa não é guardada (decisão 5).
 *
 * Nada aqui grava: quem grava é a tela, quando a pessoa toca em Adicionar, Trocar, Mover ou num
 * botão que pede uma ação ("Sim, deixa livre"), que volta em `acao`.
 */

/** O que um botão da conversa pede. */
export type Escolha =
  | { tipo: "atalhos" }
  | { tipo: "quero_algo" }
  | { tipo: "falta_planejar" }
  | { tipo: "deixar_livre" }
  | { tipo: "chuva" }
  | { tipo: "dia"; para: "pedido" | "deixar_livre" | "chuva"; data: string }
  | { tipo: "turno_do_pedido"; data: string; turno: Turno | null }
  | { tipo: "turno_livre"; data: string; turno: Turno }
  | { tipo: "pedido"; filtro: FiltroDoPedido; jaMostrados?: readonly string[] }
  | { tipo: "aceitar_pergunta"; pergunta: PerguntaProativa }
  | { tipo: "dispensar_pergunta"; pergunta: PerguntaProativa };

export type Chip = { rotulo: string; escolha: Escolha };

/** Um item da lista de uma mensagem, cada um com o seu botão. */
export type OpcaoDaConversa<T, P> =
  | ({ tipo: "programa"; filtro: FiltroDoPedido } & OpcaoDePrograma<P>)
  | { tipo: "troca"; atividade: T; programa: P }
  | { tipo: "mover"; atividade: T };

export type RespostaDoAssistente<T, P> = { texto: string; opcoes: OpcaoDaConversa<T, P>[]; chips: Chip[] };

/** O que a tela grava antes de mostrar a resposta. Se a gravação falhar, a resposta não aparece. */
export type AcaoDaEscolha =
  | { tipo: "bloquear"; data: string; turno: Turno; motivo: string | null }
  | { tipo: "dispensar_pergunta"; id: string };

export type ResultadoDaEscolha<T, P> = { resposta: RespostaDoAssistente<T, P>; acao?: AcaoDaEscolha };

export const ATALHOS: readonly Chip[] = [
  { rotulo: "Quero algo para…", escolha: { tipo: "quero_algo" } },
  { rotulo: "O que falta planejar?", escolha: { tipo: "falta_planejar" } },
  { rotulo: "Deixar um turno livre", escolha: { tipo: "deixar_livre" } },
  { rotulo: "E se chover?", escolha: { tipo: "chuva" } },
];

const COMECAR_DE_NOVO: Chip = { rotulo: "Começar de novo", escolha: { tipo: "atalhos" } };

/** Os tipos de programa do "Quero algo para…". "Tanto faz" deixa a categoria em aberto. */
export const TIPOS_DO_PEDIDO: readonly { rotulo: string; categoria: Categoria | null }[] = [
  { rotulo: "Ao ar livre", categoria: "ar_livre" },
  { rotulo: "Cultura", categoria: "cultura" },
  { rotulo: "Comer bem", categoria: "comida_festa" },
  { rotulo: "Descansar", categoria: "descanso" },
  { rotulo: "Tanto faz", categoria: null },
];

export const NAO_ENTENDI =
  "Não entendi esse pedido. Eu entendo coisas como \"museu na segunda à tarde\". Ou escolha uma opção:";

/** Quantos dias cabem numa lista de botões sem virar parede. */
const DIAS_NOS_BOTOES = 5;
/** Quantos dias o "O que falta planejar?" escreve por extenso. */
const DIAS_NA_FRASE = 4;

type Contexto = ContextoDoAssistente<AtividadeDoAssistente>;

/**
 * O começo da conversa: a abertura com os atalhos e, quando há, a pergunta proativa da vez,
 * numa segunda mensagem com os botões dela. Depois das férias, sem atalhos.
 */
export function comecarConversa<T extends AtividadeDoAssistente, P>(
  contexto: ContextoDoAssistente<T>,
  perguntasDispensadas: ReadonlySet<string> = new Set(),
): RespostaDoAssistente<T, P>[] {
  const temDiasPelaFrente = diasQueAindaDaoParaMarcar(contexto.viagem, contexto.agora).length > 0;
  const abertura = resposta<T, P>(aberturaDaConversa(contexto), temDiasPelaFrente ? ATALHOS : []);
  const pergunta = perguntaProativa(contexto, perguntasDispensadas);
  return pergunta ? [abertura, resposta(pergunta.texto, chipsDaPergunta(pergunta))] : [abertura];
}

/**
 * Um pedido escrito, pelas palavras-chave: entendido, vira a mesma resposta dos botões. Uma frase
 * de chuva sempre tem resposta, a do botão "E se chover?", e nunca vai para a IA. Sem nenhuma
 * palavra conhecida, devolve null, e a tela decide: pergunta à IA gratuita (com conta) ou
 * responde `naoEntendeu`.
 */
export function responderAoTexto<T extends AtividadeDoAssistente, P extends ProgramaDoAssistente>(
  frase: string,
  contexto: ContextoDoAssistente<T>,
  catalogo: CatalogoDoAssistente<P>,
): RespostaDoAssistente<T, P> | null {
  const hoje = diaCorrente(contexto.agora, contexto.viagem.fuso);
  const filtro = entenderPedido(frase, { viagem: contexto.viagem, hoje, programas: catalogo.programas });
  // A chuva vem antes: "e se chover na sexta?" pede as trocas da sexta, não programas para ela.
  if (falaDeChuva(frase)) return responderAChuva(filtro?.dias ?? null, contexto, catalogo, hoje);
  return filtro ? responderAoFiltro(filtro, contexto, catalogo) : null;
}

/** O filtro de um pedido escrito, entendido pelas palavras-chave ou pela IA: a mesma resposta dos botões. */
export function responderAoFiltro<T extends AtividadeDoAssistente, P extends ProgramaDoAssistente>(
  filtro: FiltroDoPedido,
  contexto: ContextoDoAssistente<T>,
  catalogo: CatalogoDoAssistente<P>,
): RespostaDoAssistente<T, P> {
  return responderAoPedido(filtro, [], contexto, catalogo);
}

/**
 * Por que um pedido escrito não foi entendido: nem as palavras-chave nem a IA acharam nada; a
 * pessoa já fez os pedidos escritos do dia que vão para a IA; a cota grátis do site acabou; a IA
 * (ou o nosso servidor) não respondeu, e reescrever a frase não adiantaria; ou a sessão acabou, e
 * a tela já está indo para Entrar.
 */
export type MotivoDeNaoEntender = "nao_entendi" | "limite_da_pessoa" | "cota_do_site" | "fora_do_ar" | "sessao_acabou";

const COMO_PEDIR = "Eu ainda entendo coisas como \"museu na segunda à tarde\". Ou escolha uma opção:";

const NAO_ENTENDEU: Record<MotivoDeNaoEntender, string> = {
  nao_entendi: NAO_ENTENDI,
  limite_da_pessoa: `Por hoje você já fez os pedidos escritos que eu mando para a IA. ${COMO_PEDIR}`,
  cota_do_site: `Por hoje acabou a cota grátis da IA que me ajuda com pedidos escritos. ${COMO_PEDIR}`,
  fora_do_ar: `Não consegui falar agora com a IA que me ajuda com pedidos escritos. ${COMO_PEDIR}`,
  sessao_acabou: "Sua sessão terminou. Entre de novo para continuar.",
};

/**
 * A resposta honesta, com os atalhos: o assistente nunca finge que entendeu. Com a sessão que
 * acabou, sem atalhos: a página já está indo para Entrar.
 */
export function naoEntendeu<T, P>(motivo: MotivoDeNaoEntender): RespostaDoAssistente<T, P> {
  return resposta(NAO_ENTENDEU[motivo], motivo === "sessao_acabou" ? [] : ATALHOS);
}

/** A resposta a um botão, e o que a tela precisa gravar antes de mostrá-la. */
export function responder<T extends AtividadeDoAssistente, P extends ProgramaDoAssistente>(
  escolha: Escolha,
  contexto: ContextoDoAssistente<T>,
  catalogo: CatalogoDoAssistente<P>,
): ResultadoDaEscolha<T, P> {
  const hoje = diaCorrente(contexto.agora, contexto.viagem.fuso);
  switch (escolha.tipo) {
    case "atalhos":
      return { resposta: resposta("O que você quer fazer?", ATALHOS) };
    case "quero_algo":
      return { resposta: perguntarODia(diasComTurnoLivre(contexto).map((dia) => dia.data), "pedido", hoje) };
    case "falta_planejar":
      return { resposta: oQueFaltaPlanejar(contexto, hoje) };
    case "deixar_livre":
      return { resposta: perguntarODia(diasParaDeixarLivre(contexto), "deixar_livre", hoje) };
    case "chuva":
      return { resposta: perguntarODiaDaChuva(contexto, hoje) };
    case "dia":
      return { resposta: depoisDoDia(escolha, contexto, catalogo, hoje) };
    case "turno_do_pedido":
      return { resposta: perguntarOTipo(escolha.data, escolha.turno) };
    case "turno_livre":
      return deixarLivre(escolha.data, escolha.turno, null, hoje);
    case "pedido":
      return { resposta: responderAoPedido(escolha.filtro, escolha.jaMostrados ?? [], contexto, catalogo) };
    case "aceitar_pergunta":
      return aceitarPergunta(escolha.pergunta, contexto, hoje);
    case "dispensar_pergunta":
      return {
        resposta: resposta("Tudo bem. Se precisar de algo, é só pedir.", ATALHOS),
        acao: { tipo: "dispensar_pergunta", id: escolha.pergunta.id },
      };
  }
}

function resposta<T, P>(
  texto: string,
  chips: readonly Chip[] = [],
  opcoes: OpcaoDaConversa<T, P>[] = [],
): RespostaDoAssistente<T, P> {
  return { texto, opcoes, chips: [...chips] };
}

function chipsDaPergunta(pergunta: PerguntaProativa): Chip[] {
  const sim = { deixar_livre: "Sim, deixa livre", acima_do_ritmo: "Ver os programas", dia_vazio: "Quero" };
  return [
    { rotulo: sim[pergunta.tipo], escolha: { tipo: "aceitar_pergunta", pergunta } },
    { rotulo: "Não precisa", escolha: { tipo: "dispensar_pergunta", pergunta } },
  ];
}

function perguntarODia<T, P>(
  dias: readonly string[],
  para: "pedido" | "deixar_livre" | "chuva",
  hoje: string,
): RespostaDoAssistente<T, P> {
  if (dias.length === 0) {
    const semDia = {
      pedido: "Não sobrou turno livre dentro do seu ritmo até a volta.",
      deixar_livre: "Não sobrou turno sem nada marcado até a volta.",
      chuva: "Nenhum programa ao ar livre pela frente. Se chover, o plano continua de pé.",
    };
    return resposta(semDia[para], [COMECAR_DE_NOVO]);
  }
  const chips = dias.slice(0, DIAS_NOS_BOTOES).map((data) => ({
    rotulo: rotuloDoDia(data, hoje),
    escolha: { tipo: "dia", para, data } as const,
  }));
  return resposta(para === "deixar_livre" ? "Qual dia?" : "Para qual dia?", chips);
}

function perguntarODiaDaChuva<T, P>(contexto: Contexto, hoje: string): RespostaDoAssistente<T, P> {
  return perguntarODia(diasComProgramaAoArLivre(contexto), "chuva", hoje);
}

/**
 * "E se chover?" escrito, com os dias que a frase pediu. Sem dia, pergunta qual, como o botão; com
 * um dia fora das férias, diz quando elas são. Dos dias pedidos, só contam os que têm programa ao
 * ar livre para trocar: com um, já mostra as trocas dele; com mais de um, pergunta qual; com
 * nenhum, diz que o plano continua de pé.
 */
function responderAChuva<T extends AtividadeDoAssistente, P extends ProgramaDoAssistente>(
  dias: readonly string[] | null,
  contexto: ContextoDoAssistente<T>,
  catalogo: CatalogoDoAssistente<P>,
  hoje: string,
): RespostaDoAssistente<T, P> {
  if (dias === null) return perguntarODiaDaChuva(contexto, hoje);
  if (dias.length === 0) return foraDasFerias(contexto.viagem);

  const comProgramaAoArLivre = diasComProgramaAoArLivre(contexto).filter((data) => dias.includes(data));
  if (comProgramaAoArLivre.length === 1) return trocarParaChuva(comProgramaAoArLivre[0], contexto, catalogo, hoje);
  if (comProgramaAoArLivre.length > 1) return perguntarODia(comProgramaAoArLivre, "chuva", hoje);
  const quando = quandoNoComecoDaFrase(dias, hoje);
  return resposta(`${quando} não tem programa ao ar livre para trocar. Se chover, o plano continua de pé.`, [COMECAR_DE_NOVO]);
}

function quandoNoComecoDaFrase(dias: readonly string[], hoje: string): string {
  if (dias.length === 1) return diaNoComecoDaFrase(dias[0], hoje);
  return saoUmFimDeSemana(dias) ? "O fim de semana" : "Os dias que você pediu";
}

function depoisDoDia<T extends AtividadeDoAssistente, P extends ProgramaDoAssistente>(
  escolha: Extract<Escolha, { tipo: "dia" }>,
  contexto: ContextoDoAssistente<T>,
  catalogo: CatalogoDoAssistente<P>,
  hoje: string,
): RespostaDoAssistente<T, P> {
  const { data } = escolha;
  if (escolha.para === "chuva") return trocarParaChuva(data, contexto, catalogo, hoje);
  if (escolha.para === "deixar_livre") {
    const chips = turnosParaDeixarLivre(data, contexto).map((turno) => ({
      rotulo: ROTULO_TURNO[turno],
      escolha: { tipo: "turno_livre", data, turno } as const,
    }));
    return resposta("Qual turno fica livre?", chips.length > 0 ? chips : [COMECAR_DE_NOVO]);
  }
  const turnos = diasComTurnoLivre(contexto).find((dia) => dia.data === data)?.turnos ?? [];
  const chips: Chip[] = [
    ...turnos.map((turno) => ({
      rotulo: ROTULO_TURNO[turno],
      escolha: { tipo: "turno_do_pedido", data, turno } as const,
    })),
    { rotulo: "Tanto faz", escolha: { tipo: "turno_do_pedido", data, turno: null } },
  ];
  return resposta("Em que turno?", chips);
}

function perguntarOTipo<T, P>(data: string, turno: Turno | null): RespostaDoAssistente<T, P> {
  const chips = TIPOS_DO_PEDIDO.map(({ rotulo, categoria }) => ({
    rotulo,
    escolha: { tipo: "pedido", filtro: { ...FILTRO_VAZIO, dias: [data], turno, categoria } } as const,
  }));
  return resposta("Que tipo de programa?", chips);
}

function oQueFaltaPlanejar<T, P>(contexto: Contexto, hoje: string): RespostaDoAssistente<T, P> {
  const dias = diasComTurnoLivre(contexto);
  if (dias.length === 0) return resposta("Está tudo planejado até a volta, dentro do seu ritmo.", [COMECAR_DE_NOVO]);

  const escritos = dias
    .slice(0, DIAS_NA_FRASE)
    .map((dia) => `${diaNaFrase(dia.data, hoje)} (${juntarComE(dia.turnos.map((turno) => ROTULO_TURNO[turno].toLowerCase()))})`);
  const resto = dias.length - escritos.length;
  // Ponto e vírgula entre os dias, porque "quinta, 24" já tem vírgula.
  const maisDias = resto > 0 ? ` E mais ${resto} ${resto === 1 ? "dia" : "dias"}.` : "";
  const chips: Chip[] = dias.slice(0, 3).map((dia) => ({
    rotulo: `Sugerir para ${rotuloDoDia(dia.data, hoje).toLowerCase()}`,
    escolha: { tipo: "turno_do_pedido", data: dia.data, turno: null },
  }));
  return resposta(`Ainda têm turno livre: ${escritos.join("; ")}.${maisDias}`, [...chips, COMECAR_DE_NOVO]);
}

/** "manhã, tarde e noite". */
function juntarComE(partes: readonly string[]): string {
  if (partes.length <= 1) return partes.join("");
  return `${partes.slice(0, -1).join(", ")} e ${partes.at(-1)}`;
}

function deixarLivre<T, P>(
  data: string,
  turno: Turno,
  motivo: string | null,
  hoje: string,
): ResultadoDaEscolha<T, P> {
  return {
    resposta: resposta(
      `Pronto: ${diaETurnoNaFrase(data, turno, hoje)} fica livre. Não vou sugerir nada para esse turno.`,
      [COMECAR_DE_NOVO],
    ),
    acao: { tipo: "bloquear", data, turno, motivo },
  };
}

function aceitarPergunta<T extends AtividadeDoAssistente, P>(
  pergunta: PerguntaProativa,
  contexto: ContextoDoAssistente<T>,
  hoje: string,
): ResultadoDaEscolha<T, P> {
  if (pergunta.tipo === "deixar_livre") return deixarLivre(pergunta.data, pergunta.turno, pergunta.motivo, hoje);
  if (pergunta.tipo === "dia_vazio") return { resposta: perguntarOTipo(pergunta.data, null) };

  const doDia = contexto.atividades.filter(
    (atividade) => atividade.data === pergunta.data && atividade.estado === "planejada" && contaNoPlano(atividade),
  );
  const opcoes = doDia.map((atividade) => ({ tipo: "mover" as const, atividade }));
  const texto = `Estes são os programas de ${diaNaFrase(pergunta.data, hoje)}. Qual vai para o Se der tempo?`;
  return { resposta: resposta(texto, [COMECAR_DE_NOVO], opcoes) };
}

function trocarParaChuva<T extends AtividadeDoAssistente, P extends ProgramaDoAssistente>(
  data: string,
  contexto: ContextoDoAssistente<T>,
  catalogo: CatalogoDoAssistente<P>,
  hoje: string,
): RespostaDoAssistente<T, P> {
  const trocas = trocasParaChuva(data, contexto, catalogo);
  if (trocas.length === 0) {
    return resposta(`Não achei programa coberto para trocar ${diaNaFrase(data, hoje)}.`, [COMECAR_DE_NOVO]);
  }

  const quantos = programasAoArLivre(data, contexto).length;
  const programas = quantos === 1 ? "um programa" : `${quantos} programas`;
  const opcoes = trocas.map((troca) => ({ tipo: "troca" as const, ...troca }));
  return resposta(
    `${diaNoComecoDaFrase(data, hoje)} tem ${programas} ao ar livre. Se chover, dá para trocar:`,
    [COMECAR_DE_NOVO],
    opcoes,
  );
}

/**
 * A resposta a um pedido completo (pelos botões ou por texto): até três programas, ou o porquê
 * de não ter nenhum, com botões para afrouxar o pedido.
 */
function responderAoPedido<T extends AtividadeDoAssistente, P extends ProgramaDoAssistente>(
  filtro: FiltroDoPedido,
  jaMostrados: readonly string[],
  contexto: ContextoDoAssistente<T>,
  catalogo: CatalogoDoAssistente<P>,
): RespostaDoAssistente<T, P> {
  const hoje = diaCorrente(contexto.agora, contexto.viagem.fuso);
  if (filtro.dias?.length === 0) return foraDasFerias(contexto.viagem);
  if (filtro.programaId) return responderAoProgramaPedido(filtro, contexto, catalogo);

  const mostrados = new Set(jaMostrados);
  const opcoes = opcoesParaOPedido(filtro, contexto, catalogo, mostrados).map((opcao) => ({
    tipo: "programa" as const,
    filtro,
    ...opcao,
  }));
  const quando = quandoDoPedido(filtro, hoje);
  if (opcoes.length === 0) {
    const texto = jaMostrados.length > 0 ? `Não tenho outros para ${quando}.` : `Não achei programa para ${quando}.`;
    return resposta(texto, [...chipsParaAfrouxar(filtro), COMECAR_DE_NOVO]);
  }

  const vistos = [...jaMostrados, ...opcoes.map((opcao) => opcao.programa.id)];
  const temMais = opcoesParaOPedido(filtro, contexto, catalogo, new Set(vistos)).length > 0;
  const chips: Chip[] = temMais
    ? [{ rotulo: "Mostrar outros", escolha: { tipo: "pedido", filtro, jaMostrados: vistos } }, COMECAR_DE_NOVO]
    : [COMECAR_DE_NOVO];
  const frases = [
    `${jaMostrados.length > 0 ? "Mais" : "Achei"} ${quantosProgramas(opcoes.length)} para ${quando}.`,
    fraseDoPreco(filtro, opcoes.length),
    fraseDoRitmo(filtro, opcoes, contexto),
  ];
  return resposta(frases.filter(Boolean).join(" "), chips, opcoes);
}

function foraDasFerias<T, P>(viagem: { data_inicio: string; data_fim: string }): RespostaDoAssistente<T, P> {
  return resposta(`Esse dia não está nas férias, que vão de ${intervaloDeDatas(viagem.data_inicio, viagem.data_fim)}.`, ATALHOS);
}

function responderAoProgramaPedido<T extends AtividadeDoAssistente, P extends ProgramaDoAssistente>(
  filtro: FiltroDoPedido,
  contexto: ContextoDoAssistente<T>,
  catalogo: CatalogoDoAssistente<P>,
): RespostaDoAssistente<T, P> {
  const programa = catalogo.programas.find((candidato) => candidato.id === filtro.programaId);
  if (!programa) return resposta(NAO_ENTENDI, ATALHOS);
  if (estaNoPlano(programa, contexto.atividades)) {
    return resposta(`${programa.titulo} já está no seu cronograma.`, [COMECAR_DE_NOVO]);
  }
  const lugar = lugarParaOPrograma(programa, filtro, contexto);
  if (!lugar) {
    const emQualquerDia: Chip = {
      rotulo: "Qualquer dia",
      escolha: { tipo: "pedido", filtro: { ...filtro, dias: null, turno: null } },
    };
    const pediuQuando = filtro.dias !== null || filtro.turno !== null;
    return resposta(`Não achei um turno livre para ${programa.titulo}.`, [
      ...(pediuQuando ? [emQualquerDia] : []),
      COMECAR_DE_NOVO,
    ]);
  }
  return resposta(`${programa.titulo} cabe ${fraseDoLugar(lugar)}.`, [COMECAR_DE_NOVO], [
    { tipo: "programa", filtro, programa, lugar },
  ]);
}

/** Sem nada para o pedido, os botões tiram uma exigência de cada vez. */
function chipsParaAfrouxar(filtro: FiltroDoPedido): Chip[] {
  const chips: Chip[] = [];
  if (filtro.turno) chips.push({ rotulo: "Qualquer turno", escolha: { tipo: "pedido", filtro: { ...filtro, turno: null } } });
  if (filtro.categoria || filtro.gosto) {
    chips.push({
      rotulo: "Qualquer tipo",
      escolha: { tipo: "pedido", filtro: { ...filtro, categoria: null, gosto: null } },
    });
  }
  if (filtro.preco) chips.push({ rotulo: "Qualquer preço", escolha: { tipo: "pedido", filtro: { ...filtro, preco: null } } });
  return chips;
}

const QUANTOS = ["", "um programa", "dois programas", "três programas"];

function quantosProgramas(quantos: number): string {
  return QUANTOS[quantos] ?? `${quantos} programas`;
}

function fraseDoPreco(filtro: FiltroDoPedido, quantos: number): string | null {
  if (!filtro.preco) return null;
  const preco = filtro.preco === "de_graca" ? "de graça" : "de graça ou até R$ 30";
  return quantos === 1 ? `É ${preco}.` : `Todos ${preco}.`;
}

/** Com dia pedido, o encaixe pode passar do ritmo; a resposta avisa antes de a pessoa adicionar. */
function fraseDoRitmo<P>(
  filtro: FiltroDoPedido,
  opcoes: readonly { lugar: LugarSugerido; programa: P }[],
  contexto: Contexto,
): string | null {
  if (!filtro.dias) return null;
  const passaDoRitmo = opcoes.every(
    ({ lugar }) => !cabeNoRitmo(lugar, contexto.atividades, contexto.bloqueados, contexto.viagem),
  );
  if (!passaDoRitmo) return null;
  return opcoes.length === 1 ? "Com ele, o dia passa do seu ritmo." : "Com qualquer um, o dia passa do seu ritmo.";
}

/**
 * "segunda, 28, à noite", "hoje à noite", "o fim de semana", "uma noite livre", "os turnos livres".
 * Vários dias que não são um sábado e o domingo seguinte (a IA aceita "nos próximos três dias")
 * viram "os dias que você pediu".
 */
function quandoDoPedido(filtro: Pick<FiltroDoPedido, "dias" | "turno">, hoje: string): string {
  const { dias, turno } = filtro;
  if (dias && dias.length > 1) {
    const quais = saoUmFimDeSemana(dias) ? "o fim de semana" : "os dias que você pediu";
    return turno ? `${quais}, ${TURNO_NA_FRASE[turno]}` : quais;
  }
  if (dias?.length === 1) return diaETurnoNaFrase(dias[0], turno, hoje);
  if (turno) return { manha: "uma manhã livre", tarde: "uma tarde livre", noite: "uma noite livre" }[turno];
  return "os turnos livres";
}

/** "sábado, 26, à tarde", "hoje à noite" ou só o dia. */
function diaETurnoNaFrase(data: string, turno: Turno | null, hoje: string): string {
  const dia = diaNaFrase(data, hoje);
  if (!turno) return dia;
  return dia.includes(",") ? `${dia}, ${TURNO_NA_FRASE[turno]}` : `${dia} ${TURNO_NA_FRASE[turno]}`;
}
