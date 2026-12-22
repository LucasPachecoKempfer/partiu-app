import { describe, expect, it } from "vitest";
import {
  atividadeDaIdeia,
  chaveDaIdeia,
  ideiaAindaCabe,
  IDEIAS_ACEITAS,
  lerDeNovo,
  lerRespostaDaSuaIa,
  pedidoParaSuaIa,
  TAMANHO_MAXIMO_DA_RESPOSTA,
  TAMANHO_MAXIMO_DO_CAMPO,
  TURNOS_NO_PEDIDO,
  type IdeiaColada,
  type LeituraDaResposta,
  type ViagemDoPedido,
} from "@/dominio/ideias-da-sua-ia";
import { diasEntre } from "@/dominio/datas";
import { atividadeEntrada } from "@/esquemas/atividade";
import { atividade, contexto, VIAGEM, type AtividadeDeTeste } from "../apoio/assistente";

/** Férias de 21 a 31 de dezembro no Rio, ritmo Equilibrado; agora é terça, 22, às 10h. */
const FERIAS: ViagemDoPedido = { ...VIAGEM, nome_destino: "Rio de Janeiro", gostos: ["praia", "museus"], quem_vai: "casal" };

function noPlano(atividades: AtividadeDeTeste[] = [], viagem: ViagemDoPedido = FERIAS) {
  return { ...contexto(atividades), viagem };
}

function lida(texto: string, atividades: AtividadeDeTeste[] = []) {
  const leitura = lerRespostaDaSuaIa(texto, noPlano(atividades));
  if (leitura.tipo !== "lida") throw new Error(`Esperava a resposta lida, veio ${leitura.tipo}`);
  return leitura;
}

const motivos = (leitura: Extract<LeituraDaResposta, { tipo: "lida" }>) =>
  leitura.descartadas.map((descartada) => descartada.motivo);

describe("o pedido para a IA da pessoa", () => {
  it("conta o destino, as datas, quem vai, os gostos, o ritmo e os turnos livres", () => {
    const pedido = pedidoParaSuaIa(noPlano());
    expect(pedido).toContain("férias em Rio de Janeiro, de 21 de dezembro a 31 de dezembro");
    expect(pedido).toContain("Quem vai: casal.");
    expect(pedido).toContain("Do que gostamos: praia, museus.");
    expect(pedido).toContain("Ritmo: equilibrado, 2 turnos por dia.");
    // A manhã de hoje já começou: hoje só a tarde e a noite estão livres.
    expect(pedido).toContain("- 2026-12-22 (terça-feira): tarde, noite");
    expect(pedido).toContain("- 2026-12-23 (quarta-feira): manhã, tarde, noite");
    expect(pedido).toContain("AAAA-MM-DD | turno | categoria | nome do programa | lugar");
  });

  it("deixa de fora o turno ocupado e o dia que já está no ritmo", () => {
    const cheio = [atividade("museu", "2026-12-23", "manha"), atividade("praia", "2026-12-23", "tarde")];
    const pedido = pedidoParaSuaIa(noPlano([atividade("jantar", "2026-12-22", "noite"), ...cheio]));
    expect(pedido).toContain("- 2026-12-22 (terça-feira): tarde\n");
    expect(pedido).not.toContain("2026-12-23 (");
  });

  it(`leva no máximo ${TURNOS_NO_PEDIDO} turnos livres, para o texto não ficar enorme`, () => {
    const longas = { ...FERIAS, data_fim: "2027-03-31" };
    const linhasDeTurno = pedidoParaSuaIa(noPlano([], longas))
      .split("\n")
      .filter((linha) => linha.startsWith("- "));
    const turnos = linhasDeTurno.flatMap((linha) => linha.split(": ")[1].split(", "));
    expect(turnos).toHaveLength(TURNOS_NO_PEDIDO);
  });

  it("não leva nome, e-mail nem id de ninguém", () => {
    const pedido = pedidoParaSuaIa(noPlano());
    expect(pedido).not.toMatch(/@|[0-9a-f]{8}-[0-9a-f]{4}-/);
  });
});

describe("a resposta colada", () => {
  it("vira ideias com dia, turno, categoria, nome e lugar", () => {
    const { ideias, descartadas } = lida("2026-12-23 | tarde | cultura | Museu de Arte do Rio | Praça Mauá");
    expect(descartadas).toEqual([]);
    expect(ideias).toEqual([
      { linha: 1, data: "2026-12-23", turno: "tarde", categoria: "cultura", titulo: "Museu de Arte do Rio", local: "Praça Mauá" },
    ]);
  });

  it("aceita o jeito que as IAs costumam escrever: lista, número, tabela, negrito, acento e data brasileira", () => {
    const resposta = [
      "Claro! Aqui vão algumas ideias:",
      "",
      "| Data | Turno | Categoria | Nome | Lugar |",
      "|---|---|---|---|---|",
      "| 2026-12-23 | Manhã | Ao ar livre | **Trilha da Pedra Bonita** | São Conrado |",
      "- 2026-12-24 | noite | comida e festa | Ceia no Bar Urca",
      "1. 26/12/2026 | TARDE | Descanso | Tarde na Praia Vermelha | Urca",
      "Bom passeio!",
    ].join("\n");
    const { ideias, descartadas } = lida(resposta);
    expect(descartadas).toEqual([]);
    expect(ideias.map((ideia) => [ideia.linha, ideia.data, ideia.turno, ideia.categoria, ideia.titulo, ideia.local])).toEqual([
      [5, "2026-12-23", "manha", "ar_livre", "Trilha da Pedra Bonita", "São Conrado"],
      [6, "2026-12-24", "noite", "comida_festa", "Ceia no Bar Urca", null],
      [7, "2026-12-26", "tarde", "descanso", "Tarde na Praia Vermelha", "Urca"],
    ]);
  });

  it("deixa de fora, com o motivo, a linha que não fecha", () => {
    const resposta = [
      "2026-12-23 | tarde | Museu sem categoria",
      "23 de dezembro | tarde | cultura | Museu",
      "2026-02-30 | tarde | cultura | Museu",
      "2026-12-23 | madrugada | cultura | Museu",
      "2026-12-23 | tarde | esporte | Futebol",
    ].join("\n");
    expect(motivos(lida(resposta))).toEqual([
      "Faltam campos: data, turno, categoria e nome.",
      "A data não está no formato AAAA-MM-DD.",
      "A data não está no formato AAAA-MM-DD.",
      "O turno não é manhã, tarde nem noite.",
      "A categoria não é uma das quatro do Partiu.",
    ]);
  });

  it("recusa dia fora das férias, dia que já passou e turno que já começou", () => {
    const resposta = ["2027-01-05 | tarde | cultura | Museu", "2026-12-21 | tarde | cultura | Museu", "2026-12-22 | manhã | cultura | Museu"].join(
      "\n",
    );
    const leitura = lida(resposta);
    expect(leitura.ideias).toEqual([]);
    expect(motivos(leitura)).toEqual([
      "O dia não é das férias.",
      "O dia já passou.",
      "terça-feira, de manhã, já está ocupado, já começou ou passa do ritmo.",
    ]);
  });

  it("recusa o turno ocupado no plano e o que passa do ritmo, contando as ideias aceitas antes", () => {
    const plano = [atividade("museu", "2026-12-24", "manha")];
    const resposta = [
      "2026-12-24 | manhã | cultura | Outro museu",
      "2026-12-23 | manhã | cultura | Primeira",
      "2026-12-23 | manhã | cultura | Mesmo turno",
      "2026-12-23 | tarde | cultura | Segunda",
      "2026-12-23 | noite | cultura | Terceira passa do ritmo",
    ].join("\n");
    const leitura = lida(resposta, plano);
    expect(leitura.ideias.map((ideia) => ideia.titulo)).toEqual(["Primeira", "Segunda"]);
    expect(motivos(leitura)).toEqual([
      "quinta-feira, de manhã, já está ocupado, já começou ou passa do ritmo.",
      "Outra ideia já usou este turno.",
      "quarta-feira, à noite, já está ocupado, já começou ou passa do ritmo.",
    ]);
  });

  it("trata <script> e marcação como texto estranho: a linha fica de fora", () => {
    const resposta = [
      "2026-12-23 | tarde | cultura | <script>alert('oi')</script> | Centro",
      "2026-12-24 | tarde | cultura | Museu | <img src=x onerror=alert(1)>",
    ].join("\n");
    const leitura = lida(resposta);
    expect(leitura.ideias).toEqual([]);
    expect(motivos(leitura)).toEqual([
      "O nome do programa está vazio, longo demais ou tem caracteres estranhos.",
      "O lugar está longo demais ou tem caracteres estranhos.",
    ]);
  });

  it("recusa nome longo demais e corta o trecho mostrado de uma linha enorme", () => {
    const nome = "Museu ".repeat(30);
    const leitura = lida(`2026-12-23 | tarde | cultura | ${nome}`);
    expect(leitura.ideias).toEqual([]);
    expect(leitura.descartadas[0].trecho.length).toBeLessThanOrEqual(80);
  });

  it(`aceita no máximo ${IDEIAS_ACEITAS} ideias`, () => {
    const longas = { ...FERIAS, data_fim: "2027-01-31", ritmo: 3 as const };
    const dias = diasEntre("2027-01-01", "2027-01-31").slice(0, IDEIAS_ACEITAS + 2);
    const resposta = dias.map((dia) => `${dia} | tarde | cultura | Museu do dia ${dia}`).join("\n");
    const leitura = lerRespostaDaSuaIa(resposta, noPlano([], longas));
    if (leitura.tipo !== "lida") throw new Error(leitura.tipo);
    expect(leitura.ideias).toHaveLength(IDEIAS_ACEITAS);
    expect(motivos(leitura)).toEqual([`Passou de ${IDEIAS_ACEITAS} ideias.`, `Passou de ${IDEIAS_ACEITAS} ideias.`]);
  });

  it("recusa a resposta inteira quando passa do teto de tamanho", () => {
    const enorme = "2026-12-23 | tarde | cultura | Museu\n".repeat(TAMANHO_MAXIMO_DA_RESPOSTA / 10);
    expect(lerRespostaDaSuaIa(enorme, noPlano())).toEqual({ tipo: "grande_demais" });
  });

  it("aceita até o teto exato, e um caractere a mais já é grande demais", () => {
    const linha = "2026-12-23 | tarde | cultura | Museu";
    const noTeto = linha + " ".repeat(TAMANHO_MAXIMO_DA_RESPOSTA - linha.length);
    expect(lerRespostaDaSuaIa(noTeto, noPlano()).tipo).toBe("lida");
    expect(lerRespostaDaSuaIa(noTeto + " ", noPlano())).toEqual({ tipo: "grande_demais" });
  });

  it("o campo aceita mais que o teto: o que ele corta ainda passa do teto e recebe o aviso", () => {
    // Com o campo no teto exato, o navegador cortaria calado e a última linha entraria pela metade.
    expect(TAMANHO_MAXIMO_DO_CAMPO).toBeGreaterThan(TAMANHO_MAXIMO_DA_RESPOSTA);
    expect(lerRespostaDaSuaIa("x".repeat(TAMANHO_MAXIMO_DO_CAMPO), noPlano())).toEqual({ tipo: "grande_demais" });
  });

  it("sem nenhuma linha no formato, diz que não achou nada", () => {
    expect(lerRespostaDaSuaIa("Desculpe, não posso ajudar com isso.", noPlano())).toEqual({ tipo: "vazia" });
    expect(lerRespostaDaSuaIa("", noPlano())).toEqual({ tipo: "vazia" });
  });
});

describe("ler de novo depois de adicionar", () => {
  const RESPOSTA = "2026-12-23 | tarde | cultura | Museu de Arte do Rio";
  const queEntrou = atividade("da-gaveta", "2026-12-23", "tarde", { titulo: "Museu de Arte do Rio" });

  const chaveDoMuseu = chaveDaIdeia({ data: "2026-12-23", turno: "tarde", titulo: "Museu de Arte do Rio" });
  const DA_GAVETA = new Map([[chaveDoMuseu, ["da-gaveta"]]]);

  function lidaDeNovo(texto: string, atividades: AtividadeDeTeste[], adicionadas: ReadonlyMap<string, string[]>) {
    const leitura = lerDeNovo(texto, noPlano(atividades), adicionadas);
    if (leitura.tipo !== "lida") throw new Error(`Esperava a resposta lida, veio ${leitura.tipo}`);
    return leitura;
  }

  it("a ideia que entrou por esta gaveta volta na leitura nova, com a mesma chave", () => {
    const deNovo = lidaDeNovo(RESPOSTA, [queEntrou], DA_GAVETA);
    expect(deNovo.descartadas).toEqual([]);
    expect(deNovo.ideias.map(chaveDaIdeia)).toEqual(lida(RESPOSTA).ideias.map(chaveDaIdeia));
  });

  it("o que entrou por fora da gaveta continua ocupando o turno", () => {
    const deNovo = lidaDeNovo(RESPOSTA, [queEntrou], new Map());
    expect(deNovo.ideias).toEqual([]);
    expect(motivos(deNovo)).toHaveLength(1);
  });

  it("uma ideia nova no turno da que entrou fica de fora, mesmo vindo antes dela", () => {
    const deNovo = lidaDeNovo(`2026-12-23 | tarde | ar livre | Parque Lage\n${RESPOSTA}`, [queEntrou], DA_GAVETA);
    expect(deNovo.ideias.map((ideia) => [ideia.linha, ideia.titulo])).toEqual([[2, "Museu de Arte do Rio"]]);
    expect(deNovo.descartadas.map((descartada) => descartada.linha)).toEqual([1]);
  });

  it("as outras ideias da resposta nova continuam com o número da linha delas", () => {
    const texto = `${RESPOSTA}\n2026-12-24 | manha | ar livre | Parque Lage`;
    const deNovo = lidaDeNovo(texto, [queEntrou], DA_GAVETA);
    expect(deNovo.ideias.map((ideia) => [ideia.linha, ideia.titulo])).toEqual([
      [1, "Museu de Arte do Rio"],
      [2, "Parque Lage"],
    ]);
  });

  it("depois do Desfazer a atividade saiu do plano, e a ideia é lida como nova", () => {
    const deNovo = lidaDeNovo(`2026-12-23 | tarde | ar livre | Parque Lage\n${RESPOSTA}`, [], DA_GAVETA);
    expect(deNovo.ideias.map((ideia) => ideia.titulo)).toEqual(["Parque Lage"]);
    expect(deNovo.descartadas.map((descartada) => descartada.linha)).toEqual([2]);
  });

  it("a resposta grande demais é recusada também ao ler de novo, mesmo trazendo a ideia que entrou", () => {
    const enorme = `${RESPOSTA}\n${"x".repeat(TAMANHO_MAXIMO_DA_RESPOSTA)}`;
    expect(lerDeNovo(enorme, noPlano([queEntrou]), DA_GAVETA)).toEqual({ tipo: "grande_demais" });
  });

  it("sem a ideia que entrou na resposta nova, o turno dela continua ocupado", () => {
    const deNovo = lidaDeNovo("2026-12-23 | tarde | ar livre | Parque Lage", [queEntrou], DA_GAVETA);
    expect(deNovo.ideias).toEqual([]);
    expect(deNovo.descartadas.map((descartada) => descartada.linha)).toEqual([1]);
  });

  it("a mesma ideia repetida pela IA volta uma vez só, e a cópia fica de fora", () => {
    const deNovo = lidaDeNovo(`${RESPOSTA}\n${RESPOSTA}`, [queEntrou], DA_GAVETA);
    expect(deNovo.ideias.map((ideia) => ideia.linha)).toEqual([1]);
    expect(deNovo.descartadas.map((descartada) => descartada.linha)).toEqual([2]);
  });

  it("a ideia que voltou fica na ordem das linhas da resposta", () => {
    const deNovo = lidaDeNovo(`2026-12-24 | manha | ar livre | Parque Lage\n${RESPOSTA}`, [queEntrou], DA_GAVETA);
    expect(deNovo.ideias.map((ideia) => [ideia.linha, ideia.titulo])).toEqual([
      [1, "Parque Lage"],
      [2, "Museu de Arte do Rio"],
    ]);
  });

  it("a atividade descartada em outro lugar não volta como \"Adicionado\"", () => {
    const descartada = { ...queEntrou, estado: "descartada" as const };
    const deNovo = lidaDeNovo(RESPOSTA, [descartada], DA_GAVETA);
    expect(deNovo.ideias.map((ideia) => ideia.titulo)).toEqual(["Museu de Arte do Rio"]);
  });

  it("a chave junta dia, turno e título", () => {
    const ideia = lida(RESPOSTA).ideias[0];
    expect(chaveDaIdeia(ideia)).not.toBe(chaveDaIdeia({ ...ideia, turno: "noite" }));
    expect(chaveDaIdeia(ideia)).not.toBe(chaveDaIdeia({ ...ideia, data: "2026-12-24" }));
    expect(chaveDaIdeia(ideia)).not.toBe(chaveDaIdeia({ ...ideia, titulo: "Outro museu" }));
  });
});

describe("adicionar uma ideia", () => {
  const ideia: IdeiaColada = {
    linha: 1,
    data: "2026-12-23",
    turno: "tarde",
    categoria: "ar_livre",
    titulo: "Trilha do Morro da Urca",
    local: "Urca",
  };

  it("vira uma atividade de turno todo que o esquema de entrada aceita, com a nota de onde veio", () => {
    const nova = atividadeDaIdeia(ideia, { id: "11111111-1111-4111-8111-111111111111", viagemId: "22222222-2222-4222-8222-222222222222", ordem: 0 });
    expect(atividadeEntrada.safeParse(nova).success).toBe(true);
    expect(nova).toMatchObject({ duracao: "turno_todo", origem: "manual", ao_ar_livre: true, nota: "Ideia da sua IA.", sugestao_id: null });
  });

  it("confere de novo se o turno ainda está livre: outra ideia pode ter entrado antes", () => {
    expect(ideiaAindaCabe(ideia, contexto())).toBe(true);
    expect(ideiaAindaCabe(ideia, contexto([atividade("outra", "2026-12-23", "tarde")]))).toBe(false);
  });
});
