import type { AtividadeEntrada } from "@/esquemas/atividade";
import { textoColado } from "@/esquemas/ideia-colada";
import { diasComTurnoLivre, type AtividadeDoAssistente, type ContextoDoAssistente } from "./assistente";
import { dataExiste, dataPorExtenso, nomeDoDia } from "./datas";
import { diaCorrente } from "./ficou-para-tras";
import { normalizar } from "./pedido-livre";
import { contaNoPlano, type ViagemNoPlano } from "./plano";
import {
  ROTULO_GOSTO,
  ROTULO_QUEM_VAI,
  ROTULO_RITMO,
  TURNO_NA_FRASE,
  type Categoria,
  type Gosto,
  type QuemVai,
  type Turno,
} from "./tipos";

/**
 * O experimento "Pedir ideias à sua IA" (docs/plano-etapa-3.md): o Partiu monta um pedido para a
 * pessoa colar na IA que ela já usa (ChatGPT, Claude, Gemini) e lê a resposta que ela cola de
 * volta. Nada sai do navegador para fora do Partiu e não custa nada para ninguém.
 *
 * A resposta colada é dado não confiável: tem teto de tamanho, cada linha é conferida (data das
 * férias, turno livre, categoria conhecida, texto sem marcação) e o que não passa fica de fora,
 * com o motivo. As ideias que passam são desenhadas como texto e só entram com um Adicionar.
 */

/** Uma resposta de dez ideias cabe com folga; mais que isso é engano ou colagem errada. */
export const TAMANHO_MAXIMO_DA_RESPOSTA = 6000;
/**
 * O campo da resposta aceita o dobro do teto: colado maior que o teto, o texto chega inteiro (ou
 * cortado, mas ainda acima do teto) à leitura, que avisa "grande demais". Com o campo no teto
 * exato, o navegador cortaria a resposta calado, e a última linha entraria pela metade.
 */
export const TAMANHO_MAXIMO_DO_CAMPO = TAMANHO_MAXIMO_DA_RESPOSTA * 2;
/** Quantas ideias o pedido pede e quantas a leitura aceita. */
export const IDEIAS_PEDIDAS = 10;
export const IDEIAS_ACEITAS = 12;
/** Os primeiros turnos livres que vão no pedido: o bastante para duas semanas, sem um texto enorme. */
export const TURNOS_NO_PEDIDO = 30;

/** O que o pedido conta das férias. Sem nome, sem e-mail, sem nada da conta. */
export type ViagemDoPedido = ViagemNoPlano & {
  nome_destino: string;
  gostos: readonly Gosto[];
  quem_vai?: QuemVai | null;
};

type Contexto = ContextoDoAssistente<AtividadeDoAssistente> & { viagem: ViagemDoPedido };

/** Uma ideia da resposta colada que passou na conferência. `linha` conta a partir de 1. */
export type IdeiaColada = {
  linha: number;
  data: string;
  turno: Turno;
  categoria: Categoria;
  titulo: string;
  local: string | null;
};

/** Uma linha que ficou de fora, com o começo dela e o motivo, para a pessoa entender. */
export type LinhaDescartada = { linha: number; trecho: string; motivo: string };

export type LeituraDaResposta =
  | { tipo: "lida"; ideias: IdeiaColada[]; descartadas: LinhaDescartada[] }
  | { tipo: "grande_demais" }
  | { tipo: "vazia" };

const TURNO_DO_TEXTO: Record<string, Turno> = { manha: "manha", tarde: "tarde", noite: "noite" };
const NOME_DO_TURNO: Record<Turno, string> = { manha: "manhã", tarde: "tarde", noite: "noite" };

const CATEGORIA_DO_TEXTO: Record<string, Categoria> = {
  "ao ar livre": "ar_livre",
  "ar livre": "ar_livre",
  cultura: "cultura",
  "comida e festa": "comida_festa",
  comida: "comida_festa",
  festa: "comida_festa",
  descanso: "descanso",
};

/** O texto que a pessoa copia e cola na IA dela. */
export function pedidoParaSuaIa(contexto: Contexto): string {
  const { viagem } = contexto;
  const turnosLivres = primeirosTurnosLivres(contexto);
  const exemplo = turnosLivres[0];
  return [
    `Estou planejando férias em ${viagem.nome_destino}, de ${dataPorExtenso(viagem.data_inicio)} a ${dataPorExtenso(viagem.data_fim)}.`,
    ...(viagem.quem_vai ? [`Quem vai: ${ROTULO_QUEM_VAI[viagem.quem_vai].toLocaleLowerCase("pt-BR")}.`] : []),
    ...(viagem.gostos.length > 0 ? [`Do que gostamos: ${viagem.gostos.map((gosto) => ROTULO_GOSTO[gosto].toLocaleLowerCase("pt-BR")).join(", ")}.`] : []),
    `Ritmo: ${ROTULO_RITMO[viagem.ritmo].nome.toLocaleLowerCase("pt-BR")}, ${ROTULO_RITMO[viagem.ritmo].descricao}.`,
    "A manhã vai das 8h às 12h, a tarde das 13h às 18h e a noite começa às 19h.",
    "",
    `Sugira até ${IDEIAS_PEDIDAS} programas que existem de verdade em ${viagem.nome_destino}, só nestes turnos livres:`,
    ...turnosLivres.map((dia) => `- ${dia.data} (${nomeDoDia(dia.data)}): ${dia.turnos.map((turno) => NOME_DO_TURNO[turno]).join(", ")}`),
    "",
    "Responda só com as linhas, uma por programa, sem mais nada, neste formato:",
    "AAAA-MM-DD | turno | categoria | nome do programa | lugar",
    "O turno é manhã, tarde ou noite. A categoria é ao ar livre, cultura, comida e festa ou descanso.",
    ...(exemplo ? [`Um exemplo do formato: ${exemplo.data} | ${NOME_DO_TURNO[exemplo.turnos[0]]} | cultura | Nome do museu | Bairro`] : []),
  ].join("\n");
}

/** Os turnos livres pela frente, dentro do ritmo, até TURNOS_NO_PEDIDO. */
function primeirosTurnosLivres(contexto: Contexto): { data: string; turnos: Turno[] }[] {
  const dias: { data: string; turnos: Turno[] }[] = [];
  let restantes = TURNOS_NO_PEDIDO;
  for (const dia of diasComTurnoLivre(contexto)) {
    if (restantes <= 0) break;
    const turnos = dia.turnos.slice(0, restantes);
    dias.push({ data: dia.data, turnos });
    restantes -= turnos.length;
  }
  return dias;
}

/** Dia, turno e título: a mesma ideia numa resposta lida de novo tem a mesma chave. */
export function chaveDaIdeia(ideia: Pick<IdeiaColada, "data" | "turno" | "titulo">): string {
  return `${ideia.data} ${ideia.turno} ${ideia.titulo}`;
}

/**
 * Ler de novo depois de adicionar. Uma linha da resposta nova que é uma ideia que já entrou por
 * esta gaveta (mesma chave, e a atividade ainda no plano) volta como ideia, e a linha dela mostra
 * "Adicionado" com o Desfazer, em vez de ficar de fora com "turno ocupado". Ela é separada antes
 * da leitura: assim uma ideia nova no mesmo turno, mesmo vindo antes, continua ficando de fora.
 *
 * `adicionadas`: a chave de cada ideia que entrou pela gaveta e as ids das atividades dela.
 */
export function lerDeNovo(
  texto: string,
  contexto: Contexto,
  adicionadas: ReadonlyMap<string, readonly string[]>,
): LeituraDaResposta {
  if (texto.length > TAMANHO_MAXIMO_DA_RESPOSTA) return { tipo: "grande_demais" };
  const idsNoPlano = new Set(contexto.atividades.filter(contaNoPlano).map((atividade) => atividade.id));
  const aindaNoPlano = (chave: string) => (adicionadas.get(chave) ?? []).some((id) => idsNoPlano.has(id));
  const idsDaGaveta = new Set([...adicionadas.values()].flat());
  // Cada linha é lida sozinha, sem as atividades da gaveta, só para saber de que ideia ela é.
  const semAsDaGaveta = { ...contexto, atividades: contexto.atividades.filter((atividade) => !idsDaGaveta.has(atividade.id)) };

  const voltaram: IdeiaColada[] = [];
  const chavesQueVoltaram = new Set<string>();
  const outrasLinhas = texto.split(/\r?\n/).map((conteudo, posicao) => {
    const sozinha = lerRespostaDaSuaIa(conteudo, semAsDaGaveta);
    const ideia = sozinha.tipo === "lida" ? sozinha.ideias[0] : undefined;
    if (!ideia) return conteudo;
    const chave = chaveDaIdeia(ideia);
    if (chavesQueVoltaram.has(chave) || !aindaNoPlano(chave)) return conteudo;
    chavesQueVoltaram.add(chave);
    voltaram.push({ ...ideia, linha: posicao + 1 });
    return ""; // a linha some da leitura do resto, e as outras não mudam de número
  });
  if (voltaram.length === 0) return lerRespostaDaSuaIa(texto, contexto);

  // O resto é lido com o plano de verdade: o turno de quem voltou continua ocupado.
  const resto = lerRespostaDaSuaIa(outrasLinhas.join("\n"), contexto);
  const { ideias, descartadas } = resto.tipo === "lida" ? resto : { ideias: [], descartadas: [] };
  const porLinha = (primeira: IdeiaColada, segunda: IdeiaColada) => primeira.linha - segunda.linha;
  return { tipo: "lida", ideias: [...voltaram, ...ideias].sort(porLinha), descartadas };
}

/**
 * Lê a resposta colada: as ideias que valem e as linhas que ficaram de fora, com o motivo. Cada
 * ideia aceita conta como um turno ocupado para as linhas seguintes: assim duas ideias não
 * disputam o mesmo turno, e as de um dia não passam juntas do ritmo.
 */
export function lerRespostaDaSuaIa(texto: string, contexto: Contexto): LeituraDaResposta {
  if (texto.length > TAMANHO_MAXIMO_DA_RESPOSTA) return { tipo: "grande_demais" };
  const ideias: IdeiaColada[] = [];
  const descartadas: LinhaDescartada[] = [];

  texto.split(/\r?\n/).forEach((conteudo, posicao) => {
    const campos = camposDaLinha(conteudo);
    if (!campos) return; // conversa da IA ("Claro! Aqui vão…") ou linha em branco
    const linha = posicao + 1;
    const descartar = (motivo: string) => descartadas.push({ linha, trecho: trechoDaLinha(conteudo), motivo });
    const comAsAceitas = { ...contexto, atividades: [...contexto.atividades, ...ideias.map(comoAtividade)] };
    const lida = lerLinha(campos, comAsAceitas, turnosLivresDoPlano(comAsAceitas), ideias);
    if (typeof lida === "string") return descartar(lida);
    if (ideias.length >= IDEIAS_ACEITAS) return descartar(`Passou de ${IDEIAS_ACEITAS} ideias.`);
    ideias.push({ linha, ...lida });
  });

  if (ideias.length === 0 && descartadas.length === 0) return { tipo: "vazia" };
  return { tipo: "lida", ideias, descartadas };
}

/**
 * Os campos de uma linha no formato pedido, ou null se a linha não é uma ideia: sem a barra, ou
 * o cabeçalho e o separador de uma tabela em Markdown. Aceita marcador de lista, número na
 * frente e as barras das pontas de uma tabela.
 */
function camposDaLinha(conteudo: string): string[] | null {
  if (!conteudo.includes("|")) return null;
  const semMarcador = conteudo.trim().replace(/^(?:[-*•]|\d{1,2}[.)])\s+/, "");
  const campos = semMarcador
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((campo) => campo.replaceAll("**", "").trim());
  const ehSeparador = campos.every((campo) => /^:?-*:?$/.test(campo));
  const ehCabecalho = ["data", "aaaa mm dd"].includes(normalizar(campos[0] ?? ""));
  return ehSeparador || ehCabecalho ? null : campos;
}

/** A ideia de uma linha, ou o motivo de ter ficado de fora. */
function lerLinha(
  campos: string[],
  contexto: Contexto,
  livres: ReadonlyMap<string, ReadonlySet<Turno>>,
  aceitas: readonly IdeiaColada[],
): Omit<IdeiaColada, "linha"> | string {
  if (campos.length < 4) return "Faltam campos: data, turno, categoria e nome.";
  const [textoDaData, textoDoTurno, textoDaCategoria, textoDoTitulo, textoDoLocal = ""] = campos;

  const data = dataDoTexto(textoDaData);
  if (!data) return "A data não está no formato AAAA-MM-DD.";
  const turno = TURNO_DO_TEXTO[normalizar(textoDoTurno)];
  if (!turno) return "O turno não é manhã, tarde nem noite.";
  const categoria = CATEGORIA_DO_TEXTO[normalizar(textoDaCategoria)];
  if (!categoria) return "A categoria não é uma das quatro do Partiu.";

  const titulo = textoColado(120).safeParse(textoDoTitulo);
  if (!titulo.success) return "O nome do programa está vazio, longo demais ou tem caracteres estranhos.";
  const local = textoDoLocal ? textoColado(200).safeParse(textoDoLocal) : null;
  if (local && !local.success) return "O lugar está longo demais ou tem caracteres estranhos.";

  if (aceitas.some((ideia) => ideia.data === data && ideia.turno === turno)) return "Outra ideia já usou este turno.";
  const motivoDoLugar = motivoParaOLugar(data, turno, contexto, livres);
  if (motivoDoLugar) return motivoDoLugar;
  return { data, turno, categoria, titulo: titulo.data, local: local?.data ?? null };
}

/** AAAA-MM-DD, como o pedido pede, ou DD/MM/AAAA, que algumas IAs escrevem mesmo assim. */
function dataDoTexto(texto: string): string | null {
  const brasileira = texto.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const data = brasileira ? `${brasileira[3]}-${brasileira[2]}-${brasileira[1]}` : texto;
  return dataExiste(data) ? data : null;
}

/** Por que a ideia não pode ir para este dia e turno, ou null se pode. */
function motivoParaOLugar(
  data: string,
  turno: Turno,
  contexto: Contexto,
  livres: ReadonlyMap<string, ReadonlySet<Turno>>,
): string | null {
  const { viagem, agora } = contexto;
  if (data < viagem.data_inicio || data > viagem.data_fim) return "O dia não é das férias.";
  if (data < diaCorrente(agora, viagem.fuso)) return "O dia já passou.";
  if (!livres.get(data)?.has(turno)) {
    return `${nomeDoDia(data)}, ${TURNO_NA_FRASE[turno]}, já está ocupado, já começou ou passa do ritmo.`;
  }
  return null;
}

/** Os turnos livres de cada dia, para conferir as linhas sem refazer a conta a cada uma. */
function turnosLivresDoPlano(contexto: Contexto): Map<string, Set<Turno>> {
  return new Map(diasComTurnoLivre(contexto).map((dia) => [dia.data, new Set(dia.turnos)]));
}

/** Uma ideia já aceita, como o plano a vê: um turno ocupado. */
function comoAtividade(ideia: IdeiaColada): AtividadeDoAssistente {
  return { id: `ideia-${ideia.linha}`, titulo: ideia.titulo, data: ideia.data, turno: ideia.turno, duracao: "turno_todo", estado: "planejada" };
}

function trechoDaLinha(conteudo: string): string {
  const limpo = conteudo.trim();
  return limpo.length > 80 ? `${limpo.slice(0, 79)}…` : limpo;
}

/**
 * A ideia ainda cabe no plano de agora? Outra ideia adicionada antes pode ter ocupado o turno,
 * ou o turno pode ter começado enquanto a gaveta estava aberta.
 */
export function ideiaAindaCabe(ideia: IdeiaColada, contexto: ContextoDoAssistente<AtividadeDoAssistente>): boolean {
  return diasComTurnoLivre(contexto).some((dia) => dia.data === ideia.data && dia.turnos.includes(ideia.turno));
}

/**
 * A atividade que entra quando a pessoa adiciona uma ideia. Fica como "manual": a ideia não é do
 * catálogo, e quem escolheu foi a pessoa, com a IA dela. A nota conta de onde veio.
 */
export function atividadeDaIdeia(
  ideia: IdeiaColada,
  identificacao: { id: string; viagemId: string; ordem: number },
): AtividadeEntrada {
  return {
    id: identificacao.id,
    viagem_id: identificacao.viagemId,
    titulo: ideia.titulo,
    data: ideia.data,
    turno: ideia.turno,
    turno_preferido: null,
    duracao: "turno_todo",
    horario: null,
    local: ideia.local,
    nota: "Ideia da sua IA.",
    categoria: ideia.categoria,
    prioridade: "normal",
    ao_ar_livre: ideia.categoria === "ar_livre",
    data_fixa: false,
    serie_id: null,
    preco: null,
    ordem: identificacao.ordem,
    estado: "planejada",
    origem: "manual",
    sugestao_id: null,
  };
}
