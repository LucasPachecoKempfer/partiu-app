import { z } from "zod";
import { data, horario, id, textoCurto } from "@/esquemas/comum";
import { CATEGORIAS, DURACOES, GOSTOS, TURNOS } from "@/dominio/tipos";

/**
 * Formato do catálogo de destinos e programas (etapa 3, docs/plano-etapa-3.md). O catálogo é
 * escrito pela equipe em arquivos do repositório e revisado por pull request; o teste
 * testes/unidade/catalogo.test.ts passa todos os arquivos por estes esquemas.
 */

/** Os grupos da tela Destinos (prancha 09). "Em casa" não é destino: usa só as ideias genéricas. */
export const TIPOS_DE_DESTINO = ["praia", "serra", "cidade_historica", "cachoeiras", "interior"] as const;
export type TipoDeDestino = (typeof TIPOS_DE_DESTINO)[number];

export const ROTULO_TIPO_DE_DESTINO: Record<TipoDeDestino, string> = {
  praia: "Praia",
  serra: "Serra",
  cidade_historica: "Cidade histórica",
  cachoeiras: "Cachoeiras",
  interior: "Interior",
};

/** Faixa de preço por pessoa. Faixa, e não valor, porque preço muda e o catálogo não acompanha. */
export const FAIXAS_DE_PRECO = ["de_graca", "ate_30", "ate_100", "mais_de_100"] as const;
export type FaixaDePreco = (typeof FAIXAS_DE_PRECO)[number];

/** Como a faixa aparece na tela e no campo preço da atividade. */
export const ROTULO_FAIXA_DE_PRECO: Record<FaixaDePreco, string> = {
  de_graca: "De graça",
  ate_30: "Até R$ 30",
  ate_100: "Até R$ 100",
  mais_de_100: "Mais de R$ 100",
};

/** Fusos do Brasil que os destinos usam (nomes da base IANA, como em viagem.fuso). */
const FUSOS_DO_BRASIL = [
  "America/Sao_Paulo",
  "America/Bahia",
  "America/Maceio",
  "America/Recife",
  "America/Fortaleza",
] as const;

/** O que todo programa tem, com ou sem destino. */
const camposDoPrograma = {
  id,
  titulo: textoCurto(120),
  categoria: z.enum(CATEGORIAS),
  /** Os gostos da viagem que o programa atende, para o rascunho preferir o que a pessoa marcou. */
  gostos: z.array(z.enum(GOSTOS)).max(3),
  duracao: z.enum(DURACOES),
  /** Os turnos em que o programa faz sentido. Programa de dia todo ocupa o dia e não tem turno. */
  turnos: z.array(z.enum(TURNOS)).max(3),
  preco: z.enum(FAIXAS_DE_PRECO),
  /** Ao ar livre: sai da sugestão quando a pessoa pergunta "e se chover?". */
  ao_ar_livre: z.boolean(),
  /** Uma frase útil para quem vai, mostrada no cartão. */
  dica: textoCurto(200),
};

/** Dia todo não tem turno; os outros têm pelo menos um, sem repetir. */
function turnosCombinamComADuracao(programa: { duracao: string; turnos: readonly string[] }) {
  const semRepetir = new Set(programa.turnos).size === programa.turnos.length;
  if (programa.duracao === "dia_todo") return programa.turnos.length === 0;
  return semRepetir && programa.turnos.length > 0;
}

const MENSAGEM_DOS_TURNOS = "Dia todo vem sem turno; os outros, com pelo menos um turno, sem repetir";

/** Programa de um destino: além dos campos comuns, onde fica e de onde veio a informação. */
export const programa = z
  .object({
    ...camposDoPrograma,
    /** Bairro ou região, como aparece no cartão: "Ipanema", "Centro Histórico". */
    local: textoCurto(200),
    /** Horário típico, só quando o lugar tem um (abertura, pôr do sol, show). Sem ele, fica o turno. */
    horario_tipico: horario.optional(),
    /** Página que confirma o programa: site oficial, secretaria de turismo ou guia de viagem. */
    fonte: z.url({ protocol: /^https$/ }),
    /** Quando a fonte foi conferida, para saber o que está velho. */
    conferido_em: data,
  })
  .strict()
  .refine(turnosCombinamComADuracao, { message: MENSAGEM_DOS_TURNOS, path: ["turnos"] });

export type Programa = z.infer<typeof programa>;

/** Ideia que serve em qualquer lugar: destino digitado livre, Em casa, ou quando o destino acaba. */
export const ideiaGenerica = z
  .object(camposDoPrograma)
  .strict()
  .refine(turnosCombinamComADuracao, { message: MENSAGEM_DOS_TURNOS, path: ["turnos"] });

export type IdeiaGenerica = z.infer<typeof ideiaGenerica>;

/** O que o rascunho e as sugestões oferecem: um programa do destino ou uma ideia genérica. */
export type ProgramaOuIdeia = Programa | IdeiaGenerica;

export const destino = z
  .object({
    id,
    /** Nome do arquivo e do endereço: "rio-de-janeiro". */
    slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use letras minúsculas, números e hífen"),
    nome: textoCurto(80),
    /** A frase do cartão de Configurar férias (prancha 10): "Praia, morro e cidade no mesmo dia." */
    frase: textoCurto(120),
    tipo: z.enum(TIPOS_DE_DESTINO),
    /** Sigla do estado: "RJ". */
    estado: z.string().regex(/^[A-Z]{2}$/, "Use a sigla do estado"),
    fuso: z.enum(FUSOS_DO_BRASIL),
    programas: z.array(programa).min(15),
  })
  .strict();

export type Destino = z.infer<typeof destino>;
