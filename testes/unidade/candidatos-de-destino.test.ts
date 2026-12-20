import { describe, expect, it } from "vitest";
import { IDS_PARA_OS_PROGRAMAS, slugDaCidade, textoDaLista } from "../../scripts/candidatos/lista.mts";
import {
  CLASSES_DE_LUGAR,
  consultaDaCidade,
  consultaDosLugares,
  escolherCidade,
  lerCandidatos,
  lerPedidoDeCidade,
  LUGARES_NA_LISTA,
  type Candidato,
} from "../../scripts/candidatos/wikidata.mts";

// O script de candidatos (npm run catalogo:candidatos) fala com a Wikidata; aqui vão só as
// partes sem rede: ler o pedido, montar as consultas, ler as respostas e escrever a lista.

const ITEM = "http://www.wikidata.org/entity/";

function linhaDeCidade(id: string, nome: string, estado: string) {
  return { cidade: { value: `${ITEM}${id}` }, nome: { value: nome }, codigo: { value: `BR-${estado}` } };
}

function respostaDeCidades(...linhas: ReturnType<typeof linhaDeCidade>[]) {
  return { results: { bindings: linhas } };
}

const BONITOS = respostaDeCidades(
  linhaDeCidade("Q2341964", "Bonito", "PE"),
  linhaDeCidade("Q768535", "Bonito", "MS"),
  linhaDeCidade("Q1791871", "Bonito de Minas", "MG"),
);

type LinhaDeLugar = { id: string; nome: string; classes: string[]; mencoes?: number; site?: string; artigo?: string };

function respostaDeLugares(...lugares: LinhaDeLugar[]) {
  return {
    results: {
      bindings: lugares.map((lugar) => ({
        lugar: { value: `${ITEM}${lugar.id}` },
        nome: { value: lugar.nome },
        classes: { value: lugar.classes.map((classe) => `${ITEM}${classe}`).join(" ") },
        mencoes: { value: String(lugar.mencoes ?? 1) },
        ...(lugar.site && { umSite: { value: lugar.site } }),
        ...(lugar.artigo && { umArtigo: { value: lugar.artigo } }),
      })),
    },
  };
}

describe("lerPedidoDeCidade", () => {
  it("junta as palavras do nome, com ou sem aspas", () => {
    expect(lerPedidoDeCidade(["Ouro", "Preto"])).toEqual({ nome: "Ouro Preto" });
    expect(lerPedidoDeCidade(["Rio de Janeiro"])).toEqual({ nome: "Rio de Janeiro" });
    expect(lerPedidoDeCidade(["Santa Bárbara d'Oeste"])).toEqual({ nome: "Santa Bárbara d'Oeste" });
  });

  it("lê a sigla do estado no fim, em qualquer caixa", () => {
    expect(lerPedidoDeCidade(["Bonito", "ms"])).toEqual({ nome: "Bonito", estado: "MS" });
    expect(lerPedidoDeCidade(["São Paulo SP"])).toEqual({ nome: "São Paulo", estado: "SP" });
  });

  it("recusa o vazio e o que nome de cidade não tem", () => {
    expect(lerPedidoDeCidade([])).toBeNull();
    expect(lerPedidoDeCidade(["  "])).toBeNull();
    expect(lerPedidoDeCidade(["<script>"])).toBeNull();
    expect(lerPedidoDeCidade(['Ouro" } ; DROP'])).toBeNull();
    expect(lerPedidoDeCidade(["Cidade 2"])).toBeNull();
    expect(lerPedidoDeCidade(["A".repeat(61)])).toBeNull();
  });
});

describe("consultas", () => {
  it("põe o nome da cidade entre aspas, com as aspas de dentro escapadas", () => {
    expect(consultaDaCidade("Ouro Preto")).toContain('mwapi:search "Ouro Preto"');
    expect(consultaDaCidade('a"b\\c')).toContain('mwapi:search "a\\"b\\\\c"');
  });

  it("procura os lugares da cidade com todos os tipos da lista", () => {
    const consulta = consultaDosLugares("Q188905");
    expect(consulta).toContain("wdt:P131+ wd:Q188905");
    for (const classe of CLASSES_DE_LUGAR) expect(consulta).toContain(`wd:${classe.id}`);
    expect(consulta).toContain(`LIMIT ${LUGARES_NA_LISTA}`);
  });
});

describe("escolherCidade", () => {
  it("acha a de nome igual, sem ligar para acento e maiúscula", () => {
    const resposta = respostaDeCidades(
      linhaDeCidade("Q174", "São Paulo", "SP"),
      linhaDeCidade("Q1794983", "São Paulo de Olivença", "AM"),
    );
    expect(escolherCidade(resposta, { nome: "sao paulo" })).toEqual({
      tipo: "achou",
      cidade: { id: "Q174", nome: "São Paulo", estado: "SP" },
    });
  });

  it("pede o estado quando há mais de uma de nome igual", () => {
    const escolha = escolherCidade(BONITOS, { nome: "Bonito" });
    expect(escolha.tipo).toBe("varias");
    expect(escolha.tipo === "varias" && escolha.opcoes.map((cidade) => cidade.estado)).toEqual(["PE", "MS"]);
  });

  it("usa o estado pedido para desempatar", () => {
    expect(escolherCidade(BONITOS, { nome: "Bonito", estado: "MS" })).toEqual({
      tipo: "achou",
      cidade: { id: "Q768535", nome: "Bonito", estado: "MS" },
    });
  });

  it("sem nome igual, devolve as parecidas do estado pedido", () => {
    expect(escolherCidade(BONITOS, { nome: "Bonita", estado: "MG" })).toEqual({
      tipo: "nenhuma",
      parecidas: [{ id: "Q1791871", nome: "Bonito de Minas", estado: "MG" }],
    });
  });

  it("estranha uma resposta fora do formato", () => {
    expect(() => escolherCidade({ erro: "x" }, { nome: "Bonito" })).toThrow();
  });
});

describe("lerCandidatos", () => {
  it("dá a categoria pelo tipo mais forte e lista os tipos nessa ordem", () => {
    const [palacio] = lerCandidatos(
      respostaDeLugares({ id: "Q1", nome: "Palácio dos Governadores", classes: ["Q57821", "Q33506", "Q16560"] }),
      "Ouro Preto",
    );
    expect(palacio.categoria).toBe("cultura");
    expect(palacio.tipos).toEqual(["museu", "palácio", "fortificação"]);
  });

  it("deixa a categoria a definir para atração turística e praça, a não ser que o lugar seja mais alguma coisa", () => {
    const [praca, cachoeira] = lerCandidatos(
      respostaDeLugares(
        { id: "Q1", nome: "Praça Tiradentes", classes: ["Q174782"] },
        { id: "Q2", nome: "Cachoeira das Andorinhas", classes: ["Q570116", "Q34038"] },
      ),
      "Ouro Preto",
    );
    expect(praca.categoria).toBeNull();
    expect(cachoeira.categoria).toBe("ar_livre");
  });

  it("tira o nome da cidade entre parênteses do fim, e só ele", () => {
    const nomes = lerCandidatos(
      respostaDeLugares(
        { id: "Q1", nome: "Capela de Santana (Ouro Preto)", classes: ["Q16970"] },
        { id: "Q2", nome: "Igreja Matriz de Nossa Senhora de Nazaré (Cachoeira do Campo)", classes: ["Q16970"] },
        { id: "Q3", nome: "Igreja de São Francisco de Assis  (Ouro Preto)", classes: ["Q16970"] },
      ),
      "ouro preto",
    ).map((candidato) => candidato.nome);
    expect(nomes).toEqual([
      "Capela de Santana",
      "Igreja Matriz de Nossa Senhora de Nazaré (Cachoeira do Campo)",
      "Igreja de São Francisco de Assis",
    ]);
  });

  it("guarda só os links https", () => {
    const [comSite, semSite] = lerCandidatos(
      respostaDeLugares(
        { id: "Q1", nome: "Museu da Inconfidência", classes: ["Q33506"], site: "https://museu.example", mencoes: 4 },
        { id: "Q2", nome: "Museu do Oratório", classes: ["Q33506"], site: "http://velho.example", artigo: "https://pt.wikipedia.org/wiki/X" },
      ),
      "Ouro Preto",
    );
    expect(comSite).toMatchObject({ id: "Q1", site: "https://museu.example", mencoes: 4 });
    expect(semSite.site).toBeUndefined();
    expect(semSite.artigo).toBe("https://pt.wikipedia.org/wiki/X");
  });
});

describe("a lista", () => {
  const OURO_PRETO = { id: "Q188905", nome: "Ouro Preto", estado: "MG" };

  function candidato(nome: string, categoria: Candidato["categoria"], tipos: string[]): Candidato {
    return { id: "Q1", nome, categoria, tipos, mencoes: 1 };
  }

  function lista(cidade = OURO_PRETO, candidatos: Candidato[] = []) {
    let proximo = 0;
    const criarId = () => `id-${++proximo}`;
    return textoDaLista({ cidade, candidatos, hoje: "2026-12-18", criarId });
  }

  it("faz o slug sem acento nem apóstrofo", () => {
    expect(slugDaCidade("Ouro Preto")).toBe("ouro-preto");
    expect(slugDaCidade("João Pessoa")).toBe("joao-pessoa");
    expect(slugDaCidade("Santa Bárbara d'Oeste")).toBe("santa-barbara-d-oeste");
  });

  it("separa por categoria na ordem do Partiu e pula a seção vazia", () => {
    const texto = lista(OURO_PRETO, [
      candidato("Praça Tiradentes", null, ["praça"]),
      candidato("Museu da Inconfidência", "cultura", ["museu"]),
      candidato("Cachoeira das Andorinhas", "ar_livre", ["cachoeira"]),
    ]);
    const titulos = texto.split("\n").filter((linha) => linha.startsWith("## "));
    expect(titulos).toEqual([
      "## Ao ar livre (1)",
      "## Cultura (1)",
      "## A definir (1)",
      "## O começo do arquivo do destino",
      "## Ids novos para os programas",
    ]);
  });

  it("escapa a barra vertical, que quebraria a tabela", () => {
    expect(lista(OURO_PRETO, [candidato("Bar | Restaurante", "comida_festa", ["mercado"])])).toContain(
      "| Bar \\| Restaurante | mercado |",
    );
  });

  it("começa o arquivo do destino com slug, constante, estado e fuso", () => {
    const texto = lista();
    expect(texto).toContain("// src/catalogo/destinos/ouro-preto.ts");
    expect(texto).toContain("export const OURO_PRETO: Destino = {");
    expect(texto).toContain('  id: "id-1",');
    expect(texto).toContain('  estado: "MG",');
    expect(texto).toContain('  fuso: "America/Sao_Paulo",');
    expect(texto).toContain('  conferido_em: "2026-12-18",');
  });

  it("avisa quando o fuso do estado ainda não está no esquema do catálogo", () => {
    expect(lista({ id: "Q768535", nome: "Bonito", estado: "MS" })).toContain(
      '  fuso: "America/Campo_Grande", // ainda não está em FUSOS_DO_BRASIL',
    );
  });

  it("traz ids novos para os programas, além do id do destino", () => {
    const texto = lista();
    const ids = texto.split("\n").filter((linha) => /^- id-\d+$/.test(linha));
    expect(ids).toHaveLength(IDS_PARA_OS_PROGRAMAS);
    expect(ids[0]).toBe("- id-2");
  });
});
