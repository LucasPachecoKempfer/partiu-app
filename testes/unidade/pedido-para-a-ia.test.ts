import { describe, expect, it } from "vitest";
import {
  DIAS_PARA_A_IA,
  filtroDaRespostaDaIa,
  instrucoesParaAIa,
  NENHUM_PROGRAMA,
  opcoesParaAIa,
  TANTO_FAZ,
  type RespostaDaIa,
} from "@/dominio/pedido-para-a-ia";
import { esquemaDaRespostaDaIa, esquemaJsonDaResposta, pedidoLivreEntrada } from "@/esquemas/pedido-livre";
import { VIAGEM } from "../apoio/assistente";

const PROGRAMAS = [
  { id: "cristo", titulo: "Cristo Redentor" },
  { id: "samba", titulo: "Roda de samba na Pedra do Sal" },
];
/** Terça, 22, no meio das férias de 21 a 31 de dezembro. */
const OPCOES = opcoesParaAIa(VIAGEM, "2026-12-22", PROGRAMAS);

const NADA: RespostaDaIa = { dias: [], turno: TANTO_FAZ, tipo: TANTO_FAZ, preco: TANTO_FAZ, programa: NENHUM_PROGRAMA };

describe("o que vai para a IA", () => {
  it("os dias que ainda vêm, com o dia da semana, e os programas pelo nome", () => {
    expect(OPCOES.hoje).toEqual({ data: "2026-12-22", nome: "terça-feira" });
    expect(OPCOES.dias.map((dia) => dia.data)).toEqual([
      "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26",
      "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31",
    ]);
    expect(OPCOES.programas).toEqual(PROGRAMAS);
  });

  it("antes das férias, os dias começam na ida; depois da volta, não há dia", () => {
    expect(opcoesParaAIa(VIAGEM, "2026-12-10", PROGRAMAS).dias[0].data).toBe("2026-12-21");
    expect(opcoesParaAIa(VIAGEM, "2027-01-02", PROGRAMAS).dias).toEqual([]);
  });

  it("numa viagem longa, vai só um mês de dias", () => {
    const longa = opcoesParaAIa({ data_inicio: "2027-01-01", data_fim: "2027-06-30" }, "2027-01-01", PROGRAMAS);
    expect(longa.dias).toHaveLength(DIAS_PARA_A_IA);
  });

  it("dois programas com o mesmo nome vão uma vez só: a IA responde pelo nome", () => {
    const repetidos = [...PROGRAMAS, { id: "cristo-de-novo", titulo: "Cristo Redentor" }];
    expect(opcoesParaAIa(VIAGEM, "2026-12-22", repetidos).programas).toEqual(PROGRAMAS);
  });

  it("as instruções levam hoje e os dias, e não o plano nem quem é a pessoa", () => {
    const instrucoes = instrucoesParaAIa(OPCOES);
    expect(instrucoes).toContain("Hoje é terça-feira, 2026-12-22.");
    expect(instrucoes).toContain("2026-12-26 (sábado)");
  });

  it("as instruções dizem qual data é hoje e qual é amanhã, para a IA não confundir as duas", () => {
    const instrucoes = instrucoesParaAIa(OPCOES);
    expect(instrucoes).toContain("Amanhã é quarta-feira, 2026-12-23.");
    expect(instrucoes).toContain("2026-12-22 (terça-feira, hoje)");
    expect(instrucoes).toContain("2026-12-23 (quarta-feira, amanhã)");
  });
});

describe("a resposta da IA vira o filtro dos botões", () => {
  it("dia, turno, tipo e preço", () => {
    const resposta: RespostaDaIa = { dias: ["2026-12-26"], turno: "noite", tipo: "vida_noturna", preco: "barato", programa: NENHUM_PROGRAMA };
    expect(filtroDaRespostaDaIa(resposta, OPCOES)).toEqual({
      dias: ["2026-12-26"],
      turno: "noite",
      categoria: "comida_festa",
      gosto: "vida_noturna",
      preco: "barato",
      programaId: null,
    });
  });

  it("um programa pelo nome vira o id do catálogo", () => {
    expect(filtroDaRespostaDaIa({ ...NADA, programa: "Cristo Redentor" }, OPCOES)?.programaId).toBe("cristo");
  });

  it("dias repetidos ou fora de ordem ficam uma vez cada, em ordem", () => {
    expect(filtroDaRespostaDaIa({ ...NADA, dias: ["2026-12-27", "2026-12-26", "2026-12-27"] }, OPCOES)?.dias).toEqual([
      "2026-12-26",
      "2026-12-27",
    ]);
  });

  it("tudo em tanto faz é um pedido não entendido", () => {
    expect(filtroDaRespostaDaIa(NADA, OPCOES)).toBeNull();
  });
});

describe("o esquema da resposta recusa o que a IA não podia dizer", () => {
  const esquema = esquemaDaRespostaDaIa(OPCOES);

  it("aceita uma resposta com os valores dados", () => {
    expect(esquema.safeParse({ ...NADA, dias: ["2026-12-26"], programa: "Cristo Redentor" }).success).toBe(true);
  });

  it.each([
    ["um campo a mais", { ...NADA, lugar: "Praia secreta" }],
    ["um dia fora das férias", { ...NADA, dias: ["2027-01-05"] }],
    ["um dia que já passou", { ...NADA, dias: ["2026-12-21"] }],
    ["um programa inventado", { ...NADA, programa: "Bar do Zé" }],
    ["texto no lugar de um valor", { ...NADA, turno: "à noite, depois do jantar, num lugar bem animado ".repeat(20) }],
    ["dias demais", { ...NADA, dias: OPCOES.dias.slice(0, 8).map((dia) => dia.data) }],
    ["um campo faltando", { dias: [], turno: TANTO_FAZ }],
    ["algo que não é um objeto", "museu"],
  ])("recusa %s", (_caso, resposta) => {
    expect(esquema.safeParse(resposta).success).toBe(false);
  });

  it("o esquema JSON que vai para a IA fecha os campos e não leva o $schema", () => {
    const json = esquemaJsonDaResposta(esquema);
    expect(json).not.toHaveProperty("$schema");
    expect(json).toMatchObject({
      type: "object",
      additionalProperties: false,
      required: ["dias", "turno", "tipo", "preco", "programa"],
    });
    expect(JSON.stringify(json)).toContain("Roda de samba na Pedra do Sal");
  });
});

describe("o que o navegador manda", () => {
  it("só a frase, de 1 a 200 letras", () => {
    expect(pedidoLivreEntrada.safeParse({ frase: "  quero ver o pôr do sol  " })).toEqual({
      success: true,
      data: { frase: "quero ver o pôr do sol" },
    });
    expect(pedidoLivreEntrada.safeParse({ frase: "   " }).success).toBe(false);
    expect(pedidoLivreEntrada.safeParse({ frase: "a".repeat(201) }).success).toBe(false);
    expect(pedidoLivreEntrada.safeParse({ frase: "museu", viagem_id: "outra" }).success).toBe(false);
  });
});
