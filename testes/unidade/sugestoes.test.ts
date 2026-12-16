import { describe, expect, it } from "vitest";
import type { AtividadeNoPlano } from "@/dominio/plano";
import {
  fraseDaSugestao,
  idDaSugestao,
  MAXIMO_DO_CATALOGO,
  quandoDaSugestao,
  sugestoesDoPlano,
  type ProgramaSugerivel,
} from "@/dominio/sugestoes";
import type { Gosto, Prioridade } from "@/dominio/tipos";

// Sábado, 19, a segunda, 21 de dezembro, no ritmo Equilibrado. Agora é antes das férias.
const VIAGEM = { data_inicio: "2026-12-19", data_fim: "2026-12-21", ritmo: 2 as const, fuso: "America/Sao_Paulo" };
const VIAGEM_DIAS = ["2026-12-19", "2026-12-20", "2026-12-21"];
const ANTES_DA_VIAGEM = new Date("2026-12-10T15:00:00Z");

type Atividade = AtividadeNoPlano & { titulo: string; prioridade?: Prioridade; sugestao_id?: string | null };

function seDerTempo(titulo: string, campos: Partial<Atividade> = {}): Atividade {
  return { id: titulo, titulo, duracao: "rapidinho", estado: "planejada", data: null, turno: null, ...campos };
}

function sugestoes(atividades: Atividade[], dispensadas?: ReadonlySet<string>, agora = ANTES_DA_VIAGEM) {
  return sugestoesDoPlano({ viagem: VIAGEM, atividades, bloqueados: [], agora }, dispensadas);
}

describe("Sugestões para você", () => {
  it("põe o item do Se der tempo no turno preferido, no primeiro dia que serve", () => {
    const [sugestao] = sugestoes([seDerTempo("Ilha Fiscal", { turno_preferido: "tarde" })]);
    expect(sugestao).toMatchObject({
      lugar: { data: "2026-12-19", turno: "tarde" },
      origem: "se_der_tempo",
      livre: true,
    });
  });

  it("duas sugestões não disputam o mesmo turno", () => {
    const lista = sugestoes([
      seDerTempo("Ilha Fiscal", { turno_preferido: "tarde" }),
      seDerTempo("Museu", { turno_preferido: "tarde" }),
    ]);
    expect(lista.map((sugestao) => sugestao.lugar)).toEqual([
      { data: "2026-12-19", turno: "tarde" },
      { data: "2026-12-20", turno: "tarde" },
    ]);
  });

  it("o que ficou para trás vem antes, no turno em que estava", () => {
    const atrasada: Atividade = {
      id: "trilha",
      titulo: "Trilha",
      duracao: "turno_todo",
      estado: "ficou_para_tras",
      data: "2026-12-19",
      turno: "manha",
    };
    // Domingo, 20, às 10h: sábado acabou, e a manhã de domingo já começou.
    const agora = new Date("2026-12-20T13:00:00Z");
    const lista = sugestoes([seDerTempo("Ilha Fiscal", { turno_preferido: "tarde" }), atrasada], undefined, agora);
    expect(lista.map((sugestao) => [idDaSugestao(sugestao), sugestao.origem, sugestao.lugar])).toEqual([
      ["trilha", "ficou_para_tras", { data: "2026-12-21", turno: "manha" }],
      ["Ilha Fiscal", "se_der_tempo", { data: "2026-12-20", turno: "tarde" }],
    ]);
  });

  it("a prioridade alta passa na frente no Se der tempo", () => {
    const lista = sugestoes([seDerTempo("Normal"), seDerTempo("Importante", { prioridade: "alta" })]);
    expect(lista.map((sugestao) => idDaSugestao(sugestao))).toEqual(["Importante", "Normal"]);
  });

  it("deixa de fora o que foi dispensado com Agora não", () => {
    const lista = sugestoes([seDerTempo("Ilha Fiscal"), seDerTempo("Museu")], new Set(["Ilha Fiscal"]));
    expect(lista.map((sugestao) => idDaSugestao(sugestao))).toEqual(["Museu"]);
  });

  it("não sugere um turno que estoura o ritmo do dia", () => {
    // Equilibrado (2 turnos por dia): manhã e tarde dos três dias já estão ocupadas.
    const ocupadas: Atividade[] = VIAGEM_DIAS.flatMap((data) =>
      (["manha", "tarde"] as const).map((turno) => ({
        id: `${data} ${turno}`,
        titulo: "Ocupada",
        duracao: "turno_todo" as const,
        estado: "planejada" as const,
        data,
        turno,
      })),
    );
    expect(sugestoes([...ocupadas, seDerTempo("Ilha Fiscal")])).toEqual([]);
  });

  it("depois das férias, não sugere nada", () => {
    const depois = new Date("2026-12-25T15:00:00Z");
    expect(sugestoes([seDerTempo("Ilha Fiscal")], undefined, depois)).toEqual([]);
  });

  it("diz se o turno está livre e escreve o dia como no protótipo", () => {
    const sabadoATarde = { data: "2026-12-19", turno: "tarde" as const };
    expect(fraseDaSugestao({ lugar: sabadoATarde, livre: true })).toBe(
      "Entraria no sábado, 19, à tarde, que está livre.",
    );
    expect(fraseDaSugestao({ lugar: sabadoATarde, livre: false })).toBe("Entraria no sábado, 19, à tarde.");
    expect(quandoDaSugestao(sabadoATarde)).toBe("Sábado, 19, à tarde");
    expect(quandoDaSugestao({ data: "2026-12-20", turno: null })).toBe("Domingo, 20, o dia todo");
  });
});

describe("Sugestões para você com o catálogo", () => {
  type Programa = ProgramaSugerivel & { titulo: string };

  function programa(titulo: string, campos: Partial<Programa> = {}): Programa {
    return { id: titulo, titulo, categoria: "cultura", duracao: "turno_todo", turnos: ["manha", "tarde", "noite"], gostos: [], ...campos };
  }

  function comCatalogo(atividades: Atividade[], programas: Programa[], extras: { gostos?: Gosto[]; dispensadas?: string[] } = {}) {
    return sugestoesDoPlano(
      { viagem: VIAGEM, atividades, bloqueados: [], agora: ANTES_DA_VIAGEM },
      new Set(extras.dispensadas),
      { programas, gostos: extras.gostos ?? [] },
    );
  }

  it("os programas vêm depois do que a pessoa guardou, e não disputam o lugar dela", () => {
    const lista = comCatalogo([seDerTempo("Ilha Fiscal", { turno_preferido: "tarde" })], [programa("Museu", { turnos: ["tarde"] })]);
    expect(lista.map((sugestao) => [idDaSugestao(sugestao), sugestao.origem, sugestao.lugar])).toEqual([
      ["Ilha Fiscal", "se_der_tempo", { data: "2026-12-19", turno: "tarde" }],
      ["Museu", "catalogo", { data: "2026-12-20", turno: "tarde" }],
    ]);
  });

  it("um programa só vai para um turno em que faz sentido", () => {
    const [sugestao] = comCatalogo([], [programa("Roda de samba", { categoria: "ar_livre", turnos: ["noite"] })]);
    expect(sugestao.lugar.turno).toBe("noite");
  });

  it("não sugere o programa que já está no plano nem o dispensado com Agora não", () => {
    const doRascunho: Atividade = { ...seDerTempo("Cristo"), data: "2026-12-19", turno: "manha", sugestao_id: "Cristo" };
    const lista = comCatalogo([doRascunho], [programa("Cristo"), programa("Museu"), programa("Pão de Açúcar")], {
      dispensadas: ["Museu"],
    });
    expect(lista.map((sugestao) => idDaSugestao(sugestao))).toEqual(["Pão de Açúcar"]);
  });

  it("prefere os programas que combinam com os gostos da viagem", () => {
    const lista = comCatalogo([], [programa("Museu"), programa("Praia", { gostos: ["praia"] })], { gostos: ["praia"] });
    expect(lista.map((sugestao) => idDaSugestao(sugestao))).toEqual(["Praia", "Museu"]);
  });

  it(`traz no máximo ${MAXIMO_DO_CATALOGO} programas de cada vez`, () => {
    const viagemLonga = { ...VIAGEM, data_fim: "2026-12-31" };
    const programas = Array.from({ length: 20 }, (_vazio, posicao) => programa(`Programa ${posicao}`));
    const lista = sugestoesDoPlano({ viagem: viagemLonga, atividades: [], bloqueados: [], agora: ANTES_DA_VIAGEM }, undefined, {
      programas,
      gostos: [],
    });
    expect(lista).toHaveLength(MAXIMO_DO_CATALOGO);
  });

  it("não passa do ritmo: sem turno livre dentro dele, o programa fica de fora", () => {
    const ocupadas: Atividade[] = VIAGEM_DIAS.flatMap((data) =>
      (["manha", "tarde"] as const).map((turno) => ({ ...seDerTempo(`${data} ${turno}`), data, turno, duracao: "turno_todo" as const })),
    );
    expect(comCatalogo(ocupadas, [programa("Museu")])).toEqual([]);
  });
});
