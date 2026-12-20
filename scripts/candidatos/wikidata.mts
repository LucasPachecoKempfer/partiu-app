import { z } from "zod";
import type { Categoria } from "../../src/dominio/tipos.ts";

/**
 * As consultas do script de candidatos (`npm run catalogo:candidatos`) à Wikidata, e a leitura
 * das respostas. Só a Wikidata, e não o OpenStreetMap (decidido pelo Lucas em 18/12/2026): ela é
 * de domínio público (CC0), e a OSM conta extrações pequenas repetidas, uma por destino novo,
 * como uma grande, o que traria a licença ODbL para o catálogo.
 *
 * Nada aqui acessa a rede, para dar para testar; quem chama é scripts/catalogo-candidatos.mts.
 */

export const ENDERECO_DA_WIKIDATA = "https://query.wikidata.org/sparql";

/** Quantos lugares a lista traz no máximo: os mais conhecidos já dão para escolher 15 a 30 programas. */
export const LUGARES_NA_LISTA = 150;

/** O que cada tipo de lugar da Wikidata quer dizer no Partiu. null: só olhando para saber. */
type ClasseDeLugar = { id: string; nome: string; categoria: Categoria | null };

/**
 * Os tipos de lugar que entram na lista, na ordem em que valem quando um lugar tem mais de um
 * (o Palácio dos Governadores é palácio, fortificação e museu: fica museu). Os ids são da
 * Wikidata; a consulta pega também as subclasses (basílica é igreja, parque estadual é parque).
 * Restaurante quase não existe na Wikidata: a comida vem do guia.
 */
export const CLASSES_DE_LUGAR: readonly ClasseDeLugar[] = [
  { id: "Q33506", nome: "museu", categoria: "cultura" },
  { id: "Q1007870", nome: "galeria de arte", categoria: "cultura" },
  { id: "Q1329623", nome: "centro cultural", categoria: "cultura" },
  { id: "Q24354", nome: "teatro", categoria: "cultura" },
  { id: "Q16970", nome: "igreja", categoria: "cultura" },
  { id: "Q16560", nome: "palácio", categoria: "cultura" },
  { id: "Q57821", nome: "fortificação", categoria: "cultura" },
  { id: "Q839954", nome: "sítio arqueológico", categoria: "cultura" },
  { id: "Q4989906", nome: "monumento", categoria: "cultura" },
  { id: "Q1081138", nome: "patrimônio histórico", categoria: "cultura" },
  { id: "Q330284", nome: "mercado", categoria: "comida_festa" },
  { id: "Q40080", nome: "praia", categoria: "ar_livre" },
  { id: "Q34038", nome: "cachoeira", categoria: "ar_livre" },
  { id: "Q6017969", nome: "mirante", categoria: "ar_livre" },
  { id: "Q2143825", nome: "trilha", categoria: "ar_livre" },
  { id: "Q8502", nome: "montanha", categoria: "ar_livre" },
  { id: "Q35509", nome: "caverna", categoria: "ar_livre" },
  { id: "Q23442", nome: "ilha", categoria: "ar_livre" },
  { id: "Q23397", nome: "lago", categoria: "ar_livre" },
  { id: "Q167346", nome: "jardim botânico", categoria: "ar_livre" },
  { id: "Q43501", nome: "zoológico", categoria: "ar_livre" },
  { id: "Q22698", nome: "parque", categoria: "ar_livre" },
  { id: "Q473972", nome: "área protegida", categoria: "ar_livre" },
  { id: "Q570116", nome: "atração turística", categoria: null },
  { id: "Q174782", nome: "praça", categoria: null },
];

/** "Município do Brasil" na Wikidata: a busca da cidade só aceita itens deste tipo. */
const MUNICIPIO_DO_BRASIL = "Q3184121";

const PREFIXO_DOS_ITENS = "http://www.wikidata.org/entity/";

// ---------------------------------------------------------------------------------------------
// O que a pessoa digita

/** Letras (com acento), espaço, hífen, apóstrofo e ponto: "Ouro Preto", "Santa Bárbara d'Oeste". */
const NOME_DE_CIDADE = /^\p{L}[\p{L} .'-]{0,59}$/u;
const SIGLA_DO_ESTADO = /^[A-Za-z]{2}$/;

export type PedidoDeCidade = { nome: string; estado?: string };

/**
 * Lê os argumentos do script: o nome da cidade, com ou sem aspas, e a sigla do estado no fim,
 * opcional ("Bonito MS"). Devolve null quando não há nome ou ele tem caracteres que nome de
 * cidade não tem; assim nada estranho chega à consulta.
 */
export function lerPedidoDeCidade(argumentos: readonly string[]): PedidoDeCidade | null {
  const palavras = argumentos.flatMap((argumento) => argumento.trim().split(/\s+/)).filter(Boolean);
  const ultima = palavras.at(-1) ?? "";
  const temEstado = palavras.length > 1 && SIGLA_DO_ESTADO.test(ultima);
  const nome = (temEstado ? palavras.slice(0, -1) : palavras).join(" ");
  if (!NOME_DE_CIDADE.test(nome)) return null;
  return temEstado ? { nome, estado: ultima.toUpperCase() } : { nome };
}

/** Texto entre aspas numa consulta SPARQL. O nome já passou por NOME_DE_CIDADE; o escape é a segunda trava. */
function textoNaConsulta(texto: string): string {
  return `"${texto.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

// ---------------------------------------------------------------------------------------------
// As consultas

/** Os municípios do Brasil com nome parecido, com a sigla do estado de cada um. */
export function consultaDaCidade(nome: string): string {
  return `
SELECT DISTINCT ?cidade ?nome ?codigo WHERE {
  SERVICE wikibase:mwapi {
    bd:serviceParam wikibase:endpoint "www.wikidata.org" ;
                    wikibase:api "EntitySearch" ;
                    mwapi:search ${textoNaConsulta(nome)} ;
                    mwapi:language "pt" ;
                    mwapi:limit "50" .
    ?cidade wikibase:apiOutputItem mwapi:item .
  }
  ?cidade wdt:P31 wd:${MUNICIPIO_DO_BRASIL} ; wdt:P131 ?estado .
  ?estado wdt:P300 ?codigo .
  ?cidade rdfs:label ?nome . FILTER(LANG(?nome) = "pt")
}`;
}

/**
 * Os lugares da cidade com um dos tipos de CLASSES_DE_LUGAR, os mais conhecidos primeiro (pelo
 * número de Wikipédias e outros sites da Wikimedia que falam deles).
 *
 * O optimizer "None" faz o banco seguir a ordem escrita: começar pela cidade e subir dos tipos
 * dos lugares até as classes. Na ordem que ele escolhe sozinho, desce das classes para todas as
 * subclasses (parque, área protegida...) e estoura o tempo até em Ouro Preto.
 *
 * O nome vem em português quando há; senão no rótulo geral ("mul") ou em inglês. Em Bonito, a
 * cachoeira da Estância Mimosa e a Praia da Figueira só têm nome em inglês.
 */
export function consultaDosLugares(cidadeId: string): string {
  const classes = CLASSES_DE_LUGAR.map((classe) => `wd:${classe.id}`).join(" ");
  return `
SELECT ?lugar ?nome (GROUP_CONCAT(DISTINCT ?classe; separator=" ") AS ?classes)
       (SAMPLE(?site) AS ?umSite) (SAMPLE(?artigo) AS ?umArtigo) ?mencoes WHERE {
  {
    SELECT DISTINCT ?lugar ?classe WHERE {
      hint:Query hint:optimizer "None" .
      ?lugar wdt:P131+ wd:${cidadeId} .
      ?lugar wdt:P31 ?tipo .
      ?tipo wdt:P279* ?classe .
      VALUES ?classe { ${classes} }
    }
  }
  OPTIONAL { ?lugar rdfs:label ?nomeEmPortugues . FILTER(LANG(?nomeEmPortugues) = "pt") }
  OPTIONAL { ?lugar rdfs:label ?nomeGeral . FILTER(LANG(?nomeGeral) = "mul") }
  OPTIONAL { ?lugar rdfs:label ?nomeEmIngles . FILTER(LANG(?nomeEmIngles) = "en") }
  BIND(COALESCE(?nomeEmPortugues, ?nomeGeral, ?nomeEmIngles) AS ?nome)
  FILTER(BOUND(?nome))
  ?lugar wikibase:sitelinks ?mencoes .
  OPTIONAL { ?lugar wdt:P856 ?site }
  OPTIONAL { ?artigo schema:about ?lugar ; schema:isPartOf <https://pt.wikipedia.org/> }
}
GROUP BY ?lugar ?nome ?mencoes
ORDER BY DESC(?mencoes)
LIMIT ${LUGARES_NA_LISTA}`;
}

// ---------------------------------------------------------------------------------------------
// As respostas

/** Um valor da resposta SPARQL em JSON: { "type": "uri", "value": "..." }. */
const valor = z.object({ value: z.string() });

function respostaSparql<Linha extends z.ZodRawShape>(linha: Linha) {
  return z.object({ results: z.object({ bindings: z.array(z.object(linha)) }) });
}

const respostaDaCidade = respostaSparql({ cidade: valor, nome: valor, codigo: valor });

const respostaDosLugares = respostaSparql({
  lugar: valor,
  nome: valor,
  classes: valor,
  mencoes: valor,
  umSite: valor.optional(),
  umArtigo: valor.optional(),
});

export type Cidade = { id: string; nome: string; estado: string };

export type EscolhaDaCidade =
  | { tipo: "achou"; cidade: Cidade }
  | { tipo: "varias"; opcoes: Cidade[] }
  | { tipo: "nenhuma"; parecidas: Cidade[] };

/** Para comparar nomes sem ligar para acento, maiúscula e espaço sobrando. */
function semAcento(texto: string): string {
  return texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
}

function itemDaWikidata(endereco: string): string {
  return endereco.startsWith(PREFIXO_DOS_ITENS) ? endereco.slice(PREFIXO_DOS_ITENS.length) : endereco;
}

/**
 * Escolhe a cidade do pedido entre as que a busca achou: a de nome igual, no estado pedido se
 * houver. Duas de nome igual (há Bonito em cinco estados) pedem a sigla do estado; nenhuma
 * devolve as parecidas, para a pessoa ver se escreveu diferente.
 */
export function escolherCidade(resposta: unknown, pedido: PedidoDeCidade): EscolhaDaCidade {
  const todas = respostaDaCidade.parse(resposta).results.bindings.map((linha) => ({
    id: itemDaWikidata(linha.cidade.value),
    nome: linha.nome.value,
    estado: linha.codigo.value.replace(/^BR-/, ""),
  }));
  const doEstado = pedido.estado ? todas.filter((cidade) => cidade.estado === pedido.estado) : todas;
  const iguais = doEstado.filter((cidade) => semAcento(cidade.nome) === semAcento(pedido.nome));
  if (iguais.length === 1) return { tipo: "achou", cidade: iguais[0] };
  if (iguais.length > 1) return { tipo: "varias", opcoes: iguais };
  return { tipo: "nenhuma", parecidas: doEstado };
}

export type Candidato = {
  id: string;
  nome: string;
  /** Os tipos do lugar, do mais forte para o mais fraco: "museu", "palácio". */
  tipos: string[];
  categoria: Categoria | null;
  mencoes: number;
  site?: string;
  artigo?: string;
};

/** "Teatro Municipal de Ouro Preto" fica; "Capela de Santana (Ouro Preto)" perde o "(Ouro Preto)". */
function semACidadeNoFim(nome: string, cidade: string): string {
  const entreParenteses = /\s*\(([^)]*)\)$/.exec(nome);
  const nomeLimpo = entreParenteses && semAcento(entreParenteses[1]) === semAcento(cidade)
    ? nome.slice(0, entreParenteses.index)
    : nome;
  return nomeLimpo.replace(/\s+/g, " ").trim();
}

/** Os tipos do lugar na ordem de CLASSES_DE_LUGAR, que decide a categoria sugerida. */
function classesDoLugar(classes: string): ClasseDeLugar[] {
  const ids = new Set(classes.split(" ").map(itemDaWikidata));
  return CLASSES_DE_LUGAR.filter((classe) => ids.has(classe.id));
}

/** Só endereço https entra na lista, que vira link no arquivo. */
function seForHttps(endereco: string | undefined): string | undefined {
  return endereco?.startsWith("https://") ? endereco : undefined;
}

/** Os candidatos da resposta, já na ordem da consulta (os mais conhecidos primeiro). */
export function lerCandidatos(resposta: unknown, cidade: string): Candidato[] {
  return respostaDosLugares.parse(resposta).results.bindings.map((linha) => {
    const classes = classesDoLugar(linha.classes.value);
    return {
      id: itemDaWikidata(linha.lugar.value),
      nome: semACidadeNoFim(linha.nome.value, cidade),
      tipos: classes.map((classe) => classe.nome),
      categoria: classes.find((classe) => classe.categoria !== null)?.categoria ?? null,
      mencoes: Number(linha.mencoes.value),
      site: seForHttps(linha.umSite?.value),
      artigo: seForHttps(linha.umArtigo?.value),
    };
  });
}
