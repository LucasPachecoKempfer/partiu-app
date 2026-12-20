import type { Categoria } from "../../src/dominio/tipos.ts";
import type { Candidato, Cidade } from "./wikidata.mts";

/**
 * O arquivo Markdown que o script de candidatos escreve fora do repositório: a lista de lugares
 * da cidade, separada pela categoria sugerida, e o começo do arquivo do destino, pronto para
 * colar em src/catalogo/destinos/. O passo a passo de quem escreve o destino está em
 * docs/destino-novo.md.
 */

/** Quantos ids novos o arquivo traz: o catálogo pede pelo menos 15 programas por destino. */
export const IDS_PARA_OS_PROGRAMAS = 20;

/**
 * O fuso de cada estado, como em viagem.fuso. Os do Nordeste seguem os destinos que já existem
 * (Natal e João Pessoa usam America/Recife); todos têm o mesmo horário, sem horário de verão.
 */
const FUSO_DO_ESTADO: Record<string, string> = {
  AC: "America/Rio_Branco",
  AL: "America/Maceio",
  AM: "America/Manaus",
  AP: "America/Belem",
  BA: "America/Bahia",
  CE: "America/Fortaleza",
  DF: "America/Sao_Paulo",
  ES: "America/Sao_Paulo",
  GO: "America/Sao_Paulo",
  MA: "America/Fortaleza",
  MG: "America/Sao_Paulo",
  MS: "America/Campo_Grande",
  MT: "America/Cuiaba",
  PA: "America/Belem",
  PB: "America/Recife",
  PE: "America/Recife",
  PI: "America/Fortaleza",
  PR: "America/Sao_Paulo",
  RJ: "America/Sao_Paulo",
  RN: "America/Recife",
  RO: "America/Porto_Velho",
  RR: "America/Boa_Vista",
  RS: "America/Sao_Paulo",
  SC: "America/Sao_Paulo",
  SE: "America/Maceio",
  SP: "America/Sao_Paulo",
  TO: "America/Araguaina",
};

/** Os fusos que o esquema do catálogo aceita hoje (FUSOS_DO_BRASIL em src/catalogo/esquema.ts). */
const FUSOS_DO_ESQUEMA = new Set([
  "America/Sao_Paulo",
  "America/Bahia",
  "America/Maceio",
  "America/Recife",
  "America/Fortaleza",
]);

/**
 * A ordem das seções no arquivo. Nenhum tipo de lugar da Wikidata vira descanso, que fica a cargo
 * do guia; "A definir" junta atração turística e praça, que podem ser qualquer coisa.
 */
const SECOES: readonly { categoria: Categoria | null; titulo: string }[] = [
  { categoria: "ar_livre", titulo: "Ao ar livre" },
  { categoria: "cultura", titulo: "Cultura" },
  { categoria: "comida_festa", titulo: "Comida e festa" },
  { categoria: null, titulo: "A definir" },
];

/** "Ouro Preto" vira "ouro-preto", o nome do arquivo e do endereço do destino. */
export function slugDaCidade(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** "ouro-preto" vira "OURO_PRETO", o nome da constante do destino. */
function constanteDoDestino(slug: string): string {
  return slug.toUpperCase().replace(/-/g, "_");
}

/** Uma célula de tabela Markdown: a barra vertical fecharia a célula antes da hora. */
function celula(texto: string): string {
  return texto.replace(/\|/g, "\\|");
}

function linksParaConferir(candidato: Candidato): string {
  const links = [
    candidato.site && `[site](${candidato.site})`,
    candidato.artigo && `[Wikipédia](${candidato.artigo})`,
    `[Wikidata](https://www.wikidata.org/wiki/${candidato.id})`,
  ];
  return links.filter(Boolean).join(", ");
}

function tabelaDaSecao(titulo: string, candidatos: readonly Candidato[]): string[] {
  return [
    `## ${titulo} (${candidatos.length})`,
    "",
    "| Lugar | O que é | Para conferir |",
    "|---|---|---|",
    ...candidatos.map(
      (candidato) => `| ${celula(candidato.nome)} | ${candidato.tipos.join(", ")} | ${linksParaConferir(candidato)} |`,
    ),
    "",
  ];
}

function linhaDoFuso(estado: string): string {
  const fuso = FUSO_DO_ESTADO[estado];
  if (!fuso) return `  fuso: "", // não achei o fuso de ${estado}: confira na base IANA`;
  if (FUSOS_DO_ESQUEMA.has(fuso)) return `  fuso: "${fuso}",`;
  return `  fuso: "${fuso}", // ainda não está em FUSOS_DO_BRASIL (src/catalogo/esquema.ts): acrescente lá`;
}

/** O começo do arquivo do destino, no formato de src/catalogo/destinos/gramado.ts. */
function esqueletoDoDestino(cidade: Cidade, criarId: () => string, hoje: string): string[] {
  const slug = slugDaCidade(cidade.nome);
  return [
    "```ts",
    `// src/catalogo/destinos/${slug}.ts`,
    'import type { Destino } from "../esquema";',
    "",
    "/** De onde vieram os programas: o guia ou site oficial que confirma cada um. */",
    "const DO_GUIA = {",
    '  fonte: "https://",',
    `  conferido_em: "${hoje}",`,
    "};",
    "",
    `export const ${constanteDoDestino(slug)}: Destino = {`,
    `  id: "${criarId()}",`,
    `  slug: "${slug}",`,
    `  nome: "${cidade.nome}",`,
    '  frase: "", // até 120 caracteres, como "Serra gaúcha com chocolate, cascata e frio bom."',
    '  tipo: "", // praia, serra, cidade_historica, cachoeiras ou interior',
    `  estado: "${cidade.estado}",`,
    linhaDoFuso(cidade.estado),
    "  programas: [",
    "    // pelo menos 15, cada um com um dos ids abaixo",
    "  ],",
    "};",
    "```",
  ];
}

export type DadosDaLista = {
  cidade: Cidade;
  candidatos: readonly Candidato[];
  /** A data de hoje, AAAA-MM-DD, que vai no cabeçalho e no conferido_em. */
  hoje: string;
  /** Gera um UUID novo; vem de fora para o teste saber o que esperar. */
  criarId: () => string;
};

/** O arquivo inteiro. */
export function textoDaLista({ cidade, candidatos, hoje, criarId }: DadosDaLista): string {
  const secoes = SECOES.flatMap(({ categoria, titulo }) => {
    const daSecao = candidatos.filter((candidato) => candidato.categoria === categoria);
    return daSecao.length > 0 ? tabelaDaSecao(titulo, daSecao) : [];
  });
  // O destino ganha o primeiro id, e os programas os seguintes.
  const esqueleto = esqueletoDoDestino(cidade, criarId, hoje);
  const ids = Array.from({ length: IDS_PARA_OS_PROGRAMAS }, () => `- ${criarId()}`);

  return [
    `# Candidatos para ${cidade.nome} (${cidade.estado})`,
    "",
    `Tirados da Wikidata em ${hoje}: ${candidatos.length} lugares, os mais conhecidos primeiro em cada seção.`,
    "A categoria é só um palpite pelo tipo do lugar.",
    "",
    "A Wikidata é de domínio público (CC0), mas não diz turno, duração, preço nem dica. Cada programa",
    "do catálogo é conferido num site oficial ou guia, que vai no campo `fonte`, e escrito com texto",
    "nosso. O passo a passo está em docs/destino-novo.md.",
    "",
    ...secoes,
    "## O começo do arquivo do destino",
    "",
    ...esqueleto,
    "",
    "## Ids novos para os programas",
    "",
    ...ids,
    "",
  ].join("\n");
}
