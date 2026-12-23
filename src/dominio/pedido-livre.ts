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
  programas: readonly ProgramaProcurado[];
};

/**
 * `local` separa os lugares do destino das ideias genéricas, que não têm local porque não são de
 * um lugar (veja PALAVRAS_FRACAS). Ele chega porque os programas vêm inteiros do catálogo.
 */
type ProgramaProcurado = { id: string; titulo: string; local?: string };

/**
 * Entende um pedido escrito ("museu na segunda à tarde", "algo barato pro fim de semana") e
 * devolve o mesmo filtro dos botões, procurando palavras conhecidas. Não adivinha: sem nenhuma
 * palavra conhecida, devolve null, e o assistente diz que não entendeu e oferece os botões.
 */
export function entenderPedido(frase: string, contexto: ContextoDoPedido): FiltroDoPedido | null {
  const programa = programaPeloNome(` ${normalizarNome(frase)} `, contexto.programas);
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

/**
 * A frase fala de chuva ("e se chover", "caso chova", "dia chuvoso"), para o assistente responder
 * como o botão "E se chover?". Só a negação colada não conta ("se não chover", "sem chuva"): quem
 * escreve "praia amanhã se não chover" quer praia. "Não vai chover" ainda conta como chuva.
 */
export function falaDeChuva(frase: string): boolean {
  const texto = ` ${normalizar(frase)} `;
  return PALAVRAS_DA_CHUVA.some(
    (palavra) => temAlguma(texto, [palavra]) && !temAlguma(texto, [`nao ${palavra}`, `sem ${palavra}`]),
  );
}

const PALAVRAS_DA_CHUVA = [
  "chuva",
  "chuvas",
  "chuvinha",
  "chuvarada",
  "chuvoso",
  "chuvosa",
  "chover",
  "chove",
  "chova",
  "chovendo",
  "choveu",
  "chovesse",
];

/**
 * `normalizar` e a grafia de hoje, para a frase e os nomes do catálogo se encontrarem: quem escreve
 * "teatro municipal" pede o Theatro Municipal, que o catálogo escreve como na fachada.
 */
function normalizarNome(texto: string): string {
  return normalizar(texto).replace(/(^| )theatro(?= |$)/g, "$1teatro");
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
    palavras: ["barzinho", "bar", "bares", "balada", "festa", "samba", "forro", "show", "shows", "musica"],
    categoria: "comida_festa",
    gosto: "vida_noturna",
  },
  {
    palavras: ["comer", "comida", "restaurante", "almoco", "almocar", "jantar", "lanche", "cafe"],
    categoria: "comida_festa",
    gosto: "comer_bem",
  },
  { palavras: ["descansar", "descanso", "relaxar", "sossego"], categoria: "descanso", gosto: null },
  { palavras: ["compras", "comprar", "shopping", "feira", "feirinha", "mercado", "mercados"], categoria: null, gosto: "compras" },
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

/** Os dias, em ordem, são um sábado e o domingo seguinte: o fim de semana que `fimDeSemana` acha. */
export function saoUmFimDeSemana(dias: readonly string[]): boolean {
  return dias.length === 2 && diaDaSemana(dias[0]) === SABADO && dias[1] === somarDias(dias[0], 1);
}

/**
 * O nome é conferido palavra por palavra contra as listas abaixo, então as expressões entram
 * quebradas: "ar livre" vira "ar" e "livre", e "nada muito caro" vira "nada", "muito" e "caro".
 */
function palavrasDe(expressoes: readonly string[]): string[] {
  return expressoes.flatMap((expressao) => expressao.split(" "));
}

/** Palavras do nome com menos letras ("de", "na", "sol") não contam: são curtas demais para distinguir um programa. */
const TAMANHO_MINIMO_DA_PALAVRA = 4;

/**
 * Palavras do nome que não ajudam a achar um programa, porque aparecem em pedidos que não são por
 * um lugar: de preço, de dia, de tipo de passeio ("orla", "mirante", "dar uma volta") e genéricas
 * ("algo", "quero"). Sem elas, "algo perto do hotel" achava a "Trilha curta perto da cidade".
 * Também não confirmam uma palavra fraca: "dar uma volta na cidade" não pede o "Bate-volta a uma
 * cidade vizinha".
 */
const PALAVRAS_SEM_LUGAR = new Set([
  ...palavrasDe(PRECOS.flatMap((preco) => preco.palavras)),
  // Dia
  ...DIAS_DA_SEMANA,
  "hoje",
  "amanha",
  // Tipo de passeio
  "orla",
  "centro",
  "bairro",
  "passeio",
  "visita",
  "volta",
  "mirante",
  "vista",
  // Genéricas de um pedido
  "lugar",
  "programa",
  "algo",
  "mais",
  "quero",
  "fazer",
  "perto",
  "calma",
  "nova",
  "novo",
  "logo",
  "este",
  "pressa",
  "dois",
  "mundo",
]);

/**
 * Palavras de tipo e de turno. Sozinhas não acham um programa: "algo ao ar livre" achava "Manhã
 * livre para dormir até mais tarde". Mas, quando estão no nome do programa, confirmam uma palavra
 * fraca do mesmo nome: "cidade da música", "noite na lagoa".
 */
const PALAVRAS_DE_TIPO_E_TURNO = new Set([
  ...palavrasDe(TIPOS.flatMap((tipo) => tipo.palavras)),
  ...TURNOS_NA_FRASE.flatMap((turno) => turno.palavras),
]);

/**
 * Palavras de ligação: não identificam nem confirmam nada. As de três letras só contam para as
 * palavras que descrevem, que aceitam uma palavra curta do nome ("rio vermelho").
 */
const PALAVRAS_DE_LIGACAO = new Set([
  "pelo",
  "pela",
  "pelos",
  "pelas",
  "para",
  "numa",
  "como",
  "aos",
  "ate",
  "com",
  "das",
  "dos",
  "nas",
  "nos",
  "num",
  "por",
  "pra",
  "pro",
  "sem",
  "uma",
]);

/**
 * Palavras que descrevem e não nomeiam: cor, tamanho, idade, origem, jeito. Cabem em qualquer
 * lugar, então, num nome, só acham o programa junto de outra palavra dele, qualquer uma (veja
 * `temOutraDoNome`): em Porto Seguro, "coroa vermelha" é a Coroa Vermelha, mas "uma praia
 * vermelha" e "cidade alta" não acham nada; no Rio, "uma vista bonita" não é o voo de asa-delta da
 * Pedra Bonita. Quase todas saíram dos títulos do catálogo, e umas poucas comuns ("grande",
 * "velho") já esperam títulos novos: um título com uma palavra assim pede ela aqui
 * (docs/destino-novo.md), sem acento e cada forma à parte. "nova" e "calma" ficam em
 * PALAVRAS_SEM_LUGAR, que já não acham nada. "vivo" fica de fora: "ao vivo" é o jeito de pedir a
 * música ao vivo.
 */
const PALAVRAS_QUE_DESCREVEM = new Set([
  // Cor
  "azul",
  "branca",
  "branco",
  "negra",
  "negro",
  "preta",
  "preto",
  "pretos",
  "verde",
  "vermelha",
  "vermelho",
  // Tamanho e forma
  "alta",
  "alto",
  "curta",
  "gigante",
  "gigantes",
  "grande",
  "grossa",
  "maior",
  "mini",
  "pequena",
  "pequeno",
  "quebrada",
  // Idade
  "antiga",
  "antigo",
  "eterno",
  "historica",
  "historico",
  "velha",
  "velho",
  // Origem e alcance
  "argentino",
  "binacional",
  "brasileiro",
  "central",
  "frances",
  "internacional",
  "japones",
  "metropolitana",
  "municipal",
  "paraibano",
  "portugues",
  "publico",
  "real",
  "regional",
  // Jeito
  "bela",
  "bonita",
  "bonito",
  "calmo",
  "coberta",
  "demorado",
  "fina",
  "frito",
  "gostoso",
  "iluminada",
  "linda",
  "lindo",
  "mole",
  "natural",
  "tipica",
  // Lado
  "leste",
  "norte",
  "vizinha",
]);

/**
 * Palavras que às vezes distinguem o programa e às vezes não, quase todas tipos de lugar: "ilha"
 * em Salvador só pode ser a Ilha dos Frades, mas em Florianópolis está em dois nomes. Uma palavra
 * fraca acha o programa em dois casos:
 * - quando a frase traz outra palavra do mesmo nome, que pode ser de tipo ou de turno ("cidade da
 *   música", "noite na lagoa", "piscinas naturais"; "uma ilha à tarde" em Florianópolis não basta,
 *   porque nenhum nome com "ilha" tem "tarde");
 * - quando o programa é o único lugar do destino com ela no nome. As ideias genéricas não são
 *   lugar: uma delas só vale assim quando nenhum lugar do destino tem a palavra.
 * São conferidas antes das de tipo: "mercado" também pede compras, mas "um mercado" em Salvador é
 * o Mercado Modelo.
 */
const PALAVRAS_FRACAS = new Set(["lagoa", "ilha", "piscina", "piscinas", "naturais", "mercado", "cidade", "casa"]);

/**
 * Entre as PALAVRAS_FRACAS, as que só acham o programa com outra palavra do nome, mesmo num lugar
 * só do destino: "a cidade" quase sempre é o próprio destino, e "casa" é onde a pessoa fica. Em
 * Salvador, "um passeio pela cidade" não pede a "Cidade da Música da Bahia", mas "cidade da música"
 * pede.
 */
const SO_COM_OUTRA_PALAVRA = new Set(["cidade", "casa"]);

/** Em quantos nomes cada palavra aparece, contando à parte os lugares do destino e as ideias genéricas. */
type NomesComAPalavra = { lugares: ReadonlyMap<string, number>; ideias: ReadonlyMap<string, number> };

/**
 * O programa que a frase pede pelo nome, e a frase sem esse nome. O nome escrito inteiro vale
 * mais, mesmo sem palavra que identifique ("museu do amanhã" é só tipo e dia), e entre dois, o
 * mais comprido ("stand up paddle na lagoa da conceição" é o paddle, e não a Lagoa da Conceição).
 * Senão, ganha o programa cujo nome tem mais palavras na frase que o identificam ("Arpoador" acha
 * "Pôr do sol no Arpoador"). No empate, o primeiro da lista, que traz o destino antes das ideias
 * genéricas ("copacabana" acha a Praia antes do Forte).
 */
function programaPeloNome(texto: string, programas: readonly ProgramaProcurado[]): { id: string | null; semONome: string } {
  const nomeInteiro = programas
    .map((programa) => ({ id: programa.id, nome: normalizarNome(programa.titulo) }))
    .filter(({ nome }) => nome && temAlguma(texto, [nome]))
    .sort((primeiro, segundo) => segundo.nome.length - primeiro.nome.length)[0];
  if (nomeInteiro) return { id: nomeInteiro.id, semONome: texto.replace(` ${nomeInteiro.nome} `, " ") };

  const nomesComAPalavra: NomesComAPalavra = {
    lugares: contarNomesPorPalavra(programas.filter(ehLugar)),
    ideias: contarNomesPorPalavra(programas.filter((programa) => !ehLugar(programa))),
  };
  let melhor: { id: string; palavras: number } | null = null;
  for (const programa of programas) {
    const palavras = palavrasQueIdentificam(programa, texto, nomesComAPalavra).length;
    if (palavras > 0 && (!melhor || palavras > melhor.palavras)) melhor = { id: programa.id, palavras };
  }
  return { id: melhor?.id ?? null, semONome: texto };
}

/** As palavras do nome que estão na frase e identificam o programa (veja PALAVRAS_FRACAS). */
function palavrasQueIdentificam(programa: ProgramaProcurado, texto: string, nomesComAPalavra: NomesComAPalavra): string[] {
  const naFrase = palavrasDoNome(programa.titulo).filter((palavra) => temAlguma(texto, [palavra]));
  // A própria palavra fraca está entre as que confirmam: por isso, mais de uma.
  const temOutraQueConfirma = naFrase.filter(podeConfirmar).length > 1;
  return naFrase.filter((palavra) => {
    if (PALAVRAS_QUE_DESCREVEM.has(palavra)) return temOutraDoNome(palavra, programa, texto);
    if (PALAVRAS_FRACAS.has(palavra)) return temOutraQueConfirma || ehOUnicoCom(palavra, programa, nomesComAPalavra);
    return identificaSozinha(palavra);
  });
}

/**
 * Uma palavra que descreve vale com qualquer outra palavra do mesmo nome na frase, até as curtas e
 * as sem lugar, porque juntas elas são o nome: "rio vermelho" é a Casa do Rio Vermelho, e "centro
 * histórico" é o centro histórico de Fortaleza.
 */
/** "rio", "mar" e "bar" já dizem de que lugar se fala; "de", "da" e "do" não. */
const TAMANHO_MINIMO_PARA_CONFIRMAR_A_QUE_DESCREVE = 3;

function temOutraDoNome(queDescreve: string, programa: ProgramaProcurado, texto: string): boolean {
  return normalizarNome(programa.titulo)
    .split(" ")
    .some(
      (palavra) =>
        palavra !== queDescreve &&
        palavra.length >= TAMANHO_MINIMO_PARA_CONFIRMAR_A_QUE_DESCREVE &&
        !PALAVRAS_DE_LIGACAO.has(palavra) &&
        temAlguma(texto, [palavra]),
    );
}

/** Palavra do nome que confirma uma fraca: qualquer uma, menos as sem lugar e as de ligação. */
function podeConfirmar(palavra: string): boolean {
  return !PALAVRAS_SEM_LUGAR.has(palavra) && !PALAVRAS_DE_LIGACAO.has(palavra);
}

/** Palavra do nome que acha o programa sozinha: as que confirmam, menos as de tipo e de turno. */
function identificaSozinha(palavra: string): boolean {
  return podeConfirmar(palavra) && !PALAVRAS_DE_TIPO_E_TURNO.has(palavra);
}

/**
 * Se o programa é o único do seu grupo com a palavra fraca no nome: um lugar, entre os lugares do
 * destino; uma ideia genérica, entre as ideias, e só quando nenhum lugar tem a palavra ("piscina"
 * nas férias em casa é a tarde de leitura na piscina, mas em Porto de Galinhas é Muro Alto).
 */
function ehOUnicoCom(palavra: string, programa: ProgramaProcurado, nomesComAPalavra: NomesComAPalavra): boolean {
  if (SO_COM_OUTRA_PALAVRA.has(palavra)) return false;
  if (ehLugar(programa)) return nomesComAPalavra.lugares.get(palavra) === 1;
  return !nomesComAPalavra.lugares.has(palavra) && nomesComAPalavra.ideias.get(palavra) === 1;
}

function ehLugar(programa: ProgramaProcurado): boolean {
  return programa.local !== undefined;
}

/**
 * As palavras do nome com o tamanho mínimo, sem repetir: assim a contagem diz em quantos nomes a
 * palavra está, e não quantas vezes aparece.
 */
function palavrasDoNome(titulo: string): string[] {
  return [...new Set(normalizarNome(titulo).split(" ").filter((palavra) => palavra.length >= TAMANHO_MINIMO_DA_PALAVRA))];
}

/** Em quantos nomes da lista cada palavra aparece. */
function contarNomesPorPalavra(programas: readonly ProgramaProcurado[]): Map<string, number> {
  const contagem = new Map<string, number>();
  for (const palavra of programas.flatMap((programa) => palavrasDoNome(programa.titulo))) {
    contagem.set(palavra, (contagem.get(palavra) ?? 0) + 1);
  }
  return contagem;
}
