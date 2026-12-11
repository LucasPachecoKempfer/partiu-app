import { describe, expect, it } from "vitest";
import type { AtividadeNoPlano } from "@/dominio/plano";
import { fraseDaSugestao, quandoDaSugestao, sugestoesDoPlano } from "@/dominio/sugestoes";
import type { Prioridade } from "@/dominio/tipos";

// Sábado, 19, a segunda, 21 de dezembro, no ritmo Equilibrado. Agora é antes das férias.
const VIAGEM = { data_inicio: "2026-12-19", data_fim: "2026-12-21", ritmo: 2 as const, fuso: "America/Sao_Paulo" };
const VIAGEM_DIAS = ["2026-12-19", "2026-12-20", "2026-12-21"];
const ANTES_DA_VIAGEM = new Date("2026-12-10T15:00:00Z");

type Atividade = AtividadeNoPlano & { titulo: string; prioridade?: Prioridade };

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
    expect(lista.map((sugestao) => [sugestao.atividade.id, sugestao.origem, sugestao.lugar])).toEqual([
      ["trilha", "ficou_para_tras", { data: "2026-12-21", turno: "manha" }],
      ["Ilha Fiscal", "se_der_tempo", { data: "2026-12-20", turno: "tarde" }],
    ]);
  });

  it("a prioridade alta passa na frente no Se der tempo", () => {
    const lista = sugestoes([seDerTempo("Normal"), seDerTempo("Importante", { prioridade: "alta" })]);
    expect(lista.map((sugestao) => sugestao.atividade.id)).toEqual(["Importante", "Normal"]);
  });

  it("deixa de fora o que foi dispensado com Agora não", () => {
    const lista = sugestoes([seDerTempo("Ilha Fiscal"), seDerTempo("Museu")], new Set(["Ilha Fiscal"]));
    expect(lista.map((sugestao) => sugestao.atividade.id)).toEqual(["Museu"]);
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
