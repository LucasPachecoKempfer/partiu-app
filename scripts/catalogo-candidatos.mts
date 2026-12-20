/**
 * Candidatos para um destino novo do catálogo, tirados da Wikidata.
 *
 *   npm run catalogo:candidatos -- Ouro Preto
 *   npm run catalogo:candidatos -- Bonito MS
 *
 * Escreve um arquivo Markdown na pasta temporária do sistema, fora do repositório: a lista é
 * ponto de partida para quem escreve o destino, e nada dela entra no catálogo sem ser conferido
 * numa fonte e escrito com texto nosso (docs/destino-novo.md). Roda sem chave e sem cadastro.
 */
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { slugDaCidade, textoDaLista } from "./candidatos/lista.mts";
import {
  consultaDaCidade,
  consultaDosLugares,
  ENDERECO_DA_WIKIDATA,
  escolherCidade,
  lerCandidatos,
  lerPedidoDeCidade,
  type Cidade,
} from "./candidatos/wikidata.mts";

/** A Wikimedia pede um nome de programa no User-Agent. */
const NOME_DO_PROGRAMA = "partiu-catalogo-candidatos/1.0 (script de curadoria rodado a mao)";

/** A consulta dos lugares de uma capital leva uns 25 s; o serviço corta sozinho em 60 s. */
const ESPERA_MAXIMA_MS = 70_000;

const COMO_USAR = "Use: npm run catalogo:candidatos -- <cidade> [sigla do estado], como Ouro Preto ou Bonito MS";

/** Um erro que já vem com a mensagem para a pessoa, sem pilha de chamadas. */
class ErroParaMostrar extends Error {}

async function consultarWikidata(consulta: string): Promise<unknown> {
  const endereco = `${ENDERECO_DA_WIKIDATA}?${new URLSearchParams({ query: consulta })}`;
  const resposta = await fetch(endereco, {
    headers: { Accept: "application/sparql-results+json", "User-Agent": NOME_DO_PROGRAMA },
    signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
  }).catch(() => {
    throw new ErroParaMostrar("A Wikidata não respondeu ou demorou demais. Confira a internet e tente de novo.");
  });
  if (!resposta.ok) {
    throw new ErroParaMostrar(
      `A Wikidata respondeu com o código ${resposta.status}. Ela às vezes fica sobrecarregada: tente de novo em alguns minutos.`,
    );
  }
  return resposta.json();
}

function listaDeCidades(cidades: readonly Cidade[]): string {
  return cidades.map((cidade) => `  - ${cidade.nome} ${cidade.estado}`).join("\n");
}

async function acharCidade(argumentos: readonly string[]): Promise<Cidade> {
  const pedido = lerPedidoDeCidade(argumentos);
  if (!pedido) throw new ErroParaMostrar(COMO_USAR);

  const escolha = escolherCidade(await consultarWikidata(consultaDaCidade(pedido.nome)), pedido);
  if (escolha.tipo === "achou") return escolha.cidade;
  if (escolha.tipo === "varias") {
    throw new ErroParaMostrar(
      `Há mais de uma cidade com esse nome. Rode de novo com a sigla do estado:\n${listaDeCidades(escolha.opcoes)}`,
    );
  }
  const parecidas = escolha.parecidas.length > 0 ? ` Parecidas:\n${listaDeCidades(escolha.parecidas)}` : "";
  throw new ErroParaMostrar(`Não achei nenhum município do Brasil com esse nome.${parecidas}`);
}

/** A data de hoje no fuso de Brasília, AAAA-MM-DD. */
function dataDeHoje(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

async function principal() {
  const cidade = await acharCidade(process.argv.slice(2));
  console.log(`Buscando os lugares de ${cidade.nome} (${cidade.estado}) na Wikidata...`);

  const candidatos = lerCandidatos(await consultarWikidata(consultaDosLugares(cidade.id)), cidade.nome);
  if (candidatos.length === 0) {
    throw new ErroParaMostrar("A Wikidata não tem lugares turísticos com coordenada nessa cidade. Comece pelo guia.");
  }

  const pasta = join(tmpdir(), "partiu-candidatos");
  const arquivo = join(pasta, `${slugDaCidade(cidade.nome)}.md`);
  await mkdir(pasta, { recursive: true });
  await writeFile(arquivo, textoDaLista({ cidade, candidatos, hoje: dataDeHoje(), criarId: randomUUID }));
  console.log(`${candidatos.length} candidatos em ${arquivo}`);
}

principal().catch((erro: unknown) => {
  console.error(erro instanceof ErroParaMostrar ? erro.message : erro);
  process.exitCode = 1;
});
