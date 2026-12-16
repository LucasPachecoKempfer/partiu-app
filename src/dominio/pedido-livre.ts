import { diaDaSemana, diasEntre, numeroDoDia, somarDias } from "./datas";
import type { Categoria, Gosto, Turno } from "./tipos";

/**
 * O que a pessoa pediu ao assistente, pelos botões ou por texto livre (docs/plano-etapa-3.md,
 * "O assistente por regras"). Cada campo vazio quer dizer "tanto faz".
 */
export type FiltroDoPedido = {
  /**
   * Os dias pedidos, só os que ainda estão nas férias. null quando a pessoa não falou de dia;
   * lista vazia quando falou de um dia fora das férias ("domingo", e as férias acabam no sábado).
   */
  dias: readonly string[] | null;
  turno: Turno | null;
  categoria: Categoria | null;
  /** Ajuda a ordenar: quem pede praia vê as praias antes das outras coisas ao ar livre. */
  gosto: Gosto | null;
  preco: PrecoPedido | null;
  /** Um programa do catálogo pelo nome: "Arpoador", "Pão de Açúcar". */
  programaId: string | null;
};

/** "De graça" é só o que não custa nada; "barato" aceita até R$ 30. */
export type PrecoPedido = "de_graca" | "barato";

export const FILTRO_VAZIO: FiltroDoPedido = {
  dias: null,
  turno: null,
  categoria: null,
  gosto: null,
  preco: null,
  programaId: null,
};

export type ContextoDoPedido = {
  viagem: { data_inicio: string; data_fim: string };
  /** O dia de hoje no fuso da viagem: "amanhã" e "segunda" contam a partir dele. */
  hoje: string;
  programas: readonly { id: string; titulo: string }[];
};

/**
 * Entende um pedido escrito ("museu na segunda à tarde", "algo barato pro fim de semana") e
 * devolve o mesmo filtro dos botões, procurando palavras conhecidas. Não adivinha: sem nenhuma
 * palavra conhecida, devolve null, e o assistente diz que não entendeu e oferece os botões.
 */
export function entenderPedido(frase: string, contexto: ContextoDoPedido): FiltroDoPedido | null {
  const programa = programaPeloNome(` ${normalizar(frase)} `, contexto.programas);
  // O nome do programa sai da frase antes do resto: "Museu do Amanhã" não é um pedido para amanhã.
  const texto = programa.semONome;
  const tipo = TIPOS.find((candidato) => temAlguma(texto, candidato.palavras));
  const filtro: FiltroDoPedido = {
    dias: diasDoPedido(texto, contexto),
    turno: TURNOS_NA_FRASE.find((candidato) => temAlguma(texto, candidato.palavras))?.turno ?? null,
    categoria: tipo?.categoria ?? null,
    gosto: tipo?.gosto ?? null,
    preco: PRECOS.find((candidato) => temAlguma(texto, candidato.palavras))?.preco ?? null,
    programaId: programa.id,
  };
  const entendeuAlgo = Object.values(filtro).some((valor) => valor !== null);
  return entendeuAlgo ? filtro : null;
}

/** Minúsculas, sem acento e sem pontuação, para "Amanhã à noite!" e "amanha a noite" darem no mesmo. */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Palavra ou expressão inteira: "manha" não pode achar o "amanha". O texto chega com espaço nas pontas. */
function temAlguma(texto: string, palavras: readonly string[]): boolean {
  return palavras.some((palavra) => texto.includes(` ${palavra} `));
}

const TURNOS_NA_FRASE: readonly { palavras: string[]; turno: Turno }[] = [
  { palavras: ["manha", "cedo", "cedinho"], turno: "manha" },
  { palavras: ["tarde", "tardinha"], turno: "tarde" },
  { palavras: ["noite", "noitinha", "jantar"], turno: "noite" },
];

/** Na ordem em que são conferidos: "barzinho" acha a vida noturna antes do "comer". */
const TIPOS: readonly { palavras: string[]; categoria: Categoria | null; gosto: Gosto | null }[] = [
  {
    palavras: ["museu", "museus", "exposicao", "exposicoes", "cultura", "cultural", "historia", "igreja", "igrejas"],
    categoria: "cultura",
    gosto: "museus",
  },
  { palavras: ["praia", "praias", "mar"], categoria: "ar_livre", gosto: "praia" },
  { palavras: ["trilha", "trilhas", "caminhada", "cachoeira", "cachoeiras"], categoria: "ar_livre", gosto: "trilha" },
  { palavras: ["parque", "parques"], categoria: "ar_livre", gosto: "parques" },
  { palavras: ["ar livre"], categoria: "ar_livre", gosto: null },
  {
    palavras: ["barzinho", "bar", "bares", "balada", "festa", "samba", "forro", "show", "musica"],
    categoria: "comida_festa",
    gosto: "vida_noturna",
  },
  {
    palavras: ["comer", "comida", "restaurante", "almoco", "almocar", "jantar", "lanche", "cafe"],
    categoria: "comida_festa",
    gosto: "comer_bem",
  },
  { palavras: ["descansar", "descanso", "relaxar", "sossego"], categoria: "descanso", gosto: null },
  { palavras: ["compras", "comprar", "shopping", "feira", "feirinha"], categoria: null, gosto: "compras" },
];

/** "De graça" vem antes: "nada caro, de preferência de graça" pede o de graça. */
const PRECOS: readonly { palavras: string[]; preco: PrecoPedido }[] = [
  { palavras: ["de graca", "gratis", "gratuito", "gratuita", "sem gastar", "sem pagar"], preco: "de_graca" },
  { palavras: ["barato", "barata", "baratinho", "economico", "nada caro", "nada muito caro"], preco: "barato" },
];

/** 0 é domingo, como em `diaDaSemana`. */
const DIAS_DA_SEMANA: readonly string[] = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];
const SABADO = 6;
const DOMINGO = 0;

/**
 * Os dias que a frase pede, entre hoje (ou a ida, antes das férias) e a volta. O primeiro que
 * aparecer vale: "segunda" é a próxima segunda das férias, "dia 28" é o próximo dia 28.
 */
function diasDoPedido(texto: string, contexto: ContextoDoPedido): string[] | null {
  const { viagem, hoje } = contexto;
  const primeiro = hoje > viagem.data_inicio ? hoje : viagem.data_inicio;
  const pelaFrente = primeiro > viagem.data_fim ? [] : diasEntre(primeiro, viagem.data_fim);
  const nasFerias = (dias: string[]) => dias.filter((data) => pelaFrente.includes(data));

  if (temAlguma(texto, ["hoje"])) return nasFerias([hoje]);
  if (temAlguma(texto, ["depois de amanha"])) return nasFerias([somarDias(hoje, 2)]);
  if (temAlguma(texto, ["amanha"])) return nasFerias([somarDias(hoje, 1)]);
  if (temAlguma(texto, ["fim de semana", "final de semana"])) return fimDeSemana(pelaFrente);

  const numero = texto.match(/ dia (\d{1,2}) /)?.[1];
  if (numero) return primeiroQue(pelaFrente, (data) => numeroDoDia(data) === String(Number(numero)));

  const diaDaSemanaPedido = DIAS_DA_SEMANA.findIndex((nome) => temAlguma(texto, [nome]));
  if (diaDaSemanaPedido >= 0) return primeiroQue(pelaFrente, (data) => diaDaSemana(data) === diaDaSemanaPedido);
  return null;
}

function primeiroQue(dias: readonly string[], condicao: (data: string) => boolean): string[] {
  const achado = dias.find(condicao);
  return achado ? [achado] : [];
}

/** O próximo sábado e domingo das férias; num domingo, só ele. */
function fimDeSemana(pelaFrente: readonly string[]): string[] {
  const primeiro = pelaFrente.find((data) => [SABADO, DOMINGO].includes(diaDaSemana(data)));
  if (!primeiro) return [];
  const domingo = somarDias(primeiro, 1);
  const temDomingo = diaDaSemana(primeiro) === SABADO && pelaFrente.includes(domingo);
  return temDomingo ? [primeiro, domingo] : [primeiro];
}

/**
 * Palavras do nome que não ajudam a achar um programa: as de tipo ("praia" está em muitos), as
 * de dia e turno, e as pequenas.
 */
const PALAVRAS_COMUNS = new Set([
  ...TIPOS.flatMap((tipo) => tipo.palavras),
  ...TURNOS_NA_FRASE.flatMap((turno) => turno.palavras),
  ...DIAS_DA_SEMANA,
  "hoje",
  "amanha",
  "orla",
  "centro",
  "passeio",
  "visita",
  "mirante",
  "vista",
  "pelo",
  "pela",
  "para",
]);
const TAMANHO_MINIMO_DA_PALAVRA = 4;

/**
 * O programa que a frase pede pelo nome, e a frase sem esse nome. O nome escrito inteiro vale
 * mais ("museu do amanhã", mesmo sendo só palavras comuns); senão, ganha o programa cujo nome tem
 * mais palavras na frase ("Arpoador" acha "Pôr do sol no Arpoador"). No empate, o primeiro do
 * catálogo.
 */
function programaPeloNome(
  texto: string,
  programas: ContextoDoPedido["programas"],
): { id: string | null; semONome: string } {
  const nomeInteiro = programas
    .map((programa) => ({ id: programa.id, nome: normalizar(programa.titulo) }))
    .filter(({ nome }) => nome && temAlguma(texto, [nome]))
    .sort((primeiro, segundo) => segundo.nome.length - primeiro.nome.length)[0];
  if (nomeInteiro) return { id: nomeInteiro.id, semONome: texto.replace(` ${nomeInteiro.nome} `, " ") };

  let melhor: { id: string; palavras: number } | null = null;
  for (const programa of programas) {
    const palavras = palavrasQueIdentificam(programa.titulo).filter((palavra) => temAlguma(texto, [palavra])).length;
    if (palavras > 0 && (!melhor || palavras > melhor.palavras)) melhor = { id: programa.id, palavras };
  }
  return { id: melhor?.id ?? null, semONome: texto };
}

function palavrasQueIdentificam(titulo: string): string[] {
  return normalizar(titulo)
    .split(" ")
    .filter((palavra) => palavra.length >= TAMANHO_MINIMO_DA_PALAVRA && !PALAVRAS_COMUNS.has(palavra));
}
