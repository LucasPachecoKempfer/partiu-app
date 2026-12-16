import { describe, expect, it } from "vitest";
import { entenderPedido, FILTRO_VAZIO, normalizar } from "@/dominio/pedido-livre";

// Férias de segunda, 21, a quinta, 31 de dezembro de 2026; hoje é terça, 22.
const CONTEXTO = {
  viagem: { data_inicio: "2026-12-21", data_fim: "2026-12-31" },
  hoje: "2026-12-22",
  programas: [
    { id: "arpoador", titulo: "Pôr do sol no Arpoador" },
    { id: "copacabana", titulo: "Praia de Copacabana" },
    { id: "bondinho", titulo: "Bondinho do Pão de Açúcar" },
  ],
};

function entender(frase: string, contexto = CONTEXTO) {
  return entenderPedido(frase, contexto);
}

describe("entenderPedido", () => {
  it("entende dia da semana, turno e tipo, como no exemplo da tela", () => {
    expect(entender("museu na segunda à tarde")).toEqual({
      ...FILTRO_VAZIO,
      dias: ["2026-12-28"],
      turno: "tarde",
      categoria: "cultura",
      gosto: "museus",
    });
  });

  it("entende amanhã, a noite e o preço, sem ligar para acento e pontuação", () => {
    expect(entender("Quero algo pra AMANHÃ à noite, nada muito caro!")).toMatchObject({
      dias: ["2026-12-23"],
      turno: "noite",
      preco: "barato",
    });
  });

  it("não confunde o amanhã com a manhã", () => {
    expect(entender("amanhã")).toMatchObject({ dias: ["2026-12-23"], turno: null });
    expect(entender("amanhã de manhã")).toMatchObject({ dias: ["2026-12-23"], turno: "manha" });
  });

  it("entende hoje e depois de amanhã", () => {
    expect(entender("hoje")?.dias).toEqual(["2026-12-22"]);
    expect(entender("depois de amanhã")?.dias).toEqual(["2026-12-24"]);
  });

  it("o fim de semana é o próximo sábado e domingo das férias", () => {
    expect(entender("algo de graça pro fim de semana")).toMatchObject({
      dias: ["2026-12-26", "2026-12-27"],
      preco: "de_graca",
    });
  });

  it("dia 28 é o próximo dia 28 das férias", () => {
    expect(entender("o que fazer no dia 28?")?.dias).toEqual(["2026-12-28"]);
  });

  it("um dia fora das férias vira lista vazia, para o assistente dizer que não está nas férias", () => {
    expect(entender("no dia 5")?.dias).toEqual([]);
    const antesDasFerias = { ...CONTEXTO, hoje: "2026-12-10" };
    expect(entender("hoje à noite", antesDasFerias)).toMatchObject({ dias: [], turno: "noite" });
  });

  it("barzinho é vida noturna, e não comida", () => {
    expect(entender("um barzinho")).toMatchObject({ categoria: "comida_festa", gosto: "vida_noturna" });
    expect(entender("lugar bom para comer")).toMatchObject({ categoria: "comida_festa", gosto: "comer_bem" });
  });

  it("acha um programa do catálogo pelo nome", () => {
    expect(entender("quero ver o Arpoador")?.programaId).toBe("arpoador");
    expect(entender("pão de açúcar no sábado")).toMatchObject({ programaId: "bondinho", dias: ["2026-12-26"] });
  });

  it("o nome inteiro de um programa sai da frase: Museu do Amanhã não é um pedido para amanhã", () => {
    const comMuseu = { ...CONTEXTO, programas: [...CONTEXTO.programas, { id: "museu", titulo: "Museu do Amanhã" }] };
    expect(entender("museu do amanhã à noite", comMuseu)).toMatchObject({ programaId: "museu", dias: null, turno: "noite" });
    expect(entender("o que fazer amanhã?", comMuseu)).toMatchObject({ programaId: null, dias: ["2026-12-23"] });
  });

  it("uma palavra de tipo não escolhe programa: praia é o tipo, não a Praia de Copacabana", () => {
    expect(entender("praia")).toMatchObject({ programaId: null, categoria: "ar_livre", gosto: "praia" });
  });

  it("sem nenhuma palavra conhecida, não adivinha", () => {
    expect(entender("quero voar de asa delta")).toBeNull();
    expect(entender("")).toBeNull();
  });
});

describe("normalizar", () => {
  it("tira acento, pontuação e maiúsculas", () => {
    expect(normalizar("  Pôr-do-Sol, à NOITE!  ")).toBe("por do sol a noite");
  });
});
