import { describe, expect, it } from "vitest";
import type { AtividadeNoPlano, ViagemNoPlano } from "@/dominio/plano";
import { avisosDeTurnoLivre, chaveDaSugestao, listaSeDerTempo, semAsDispensadas } from "@/dominio/se-der-tempo";

const viagem: ViagemNoPlano = {
  data_inicio: "2026-12-19",
  data_fim: "2027-01-03",
  ritmo: 2,
  fuso: "America/Sao_Paulo",
};
const DIA_22_AS_10H = new Date("2026-12-22T13:00:00Z");

let proximoId = 0;
function atividade(campos: Partial<AtividadeNoPlano>): AtividadeNoPlano {
  proximoId += 1;
  return { id: `a${proximoId}`, duracao: "rapidinho", estado: "planejada", ...campos };
}

describe("lista Se der tempo", () => {
  it("tem só as atividades sem data que continuam valendo", () => {
    const semData = atividade({ data: null });
    const lista = listaSeDerTempo([
      semData,
      atividade({ data: "2026-12-22", turno: "tarde" }),
      atividade({ data: null, estado: "descartada" }),
      atividade({ data: null, apagado_em: "2026-12-21T10:00:00Z" }),
    ]);
    expect(lista).toEqual([semData]);
  });
});

describe("aviso de turno livre", () => {
  it("avisa nos turnos livres de hoje e amanhã que combinam com o turno preferido", () => {
    const praia = atividade({ data: null, turno_preferido: "tarde" });
    const avisos = avisosDeTurnoLivre({
      viagem,
      atividades: [praia],
      bloqueados: [],
      agora: DIA_22_AS_10H,
    });
    expect(avisos).toEqual([
      { data: "2026-12-22", turno: "tarde", atividades: [praia] },
      { data: "2026-12-23", turno: "tarde", atividades: [praia] },
    ]);
  });

  it("a manhã de hoje já começou: só avisa a de amanhã", () => {
    const trilha = atividade({ data: null, turno_preferido: "manha" });
    const avisos = avisosDeTurnoLivre({
      viagem,
      atividades: [trilha],
      bloqueados: [],
      agora: DIA_22_AS_10H,
    });
    expect(avisos.map((aviso) => aviso.data)).toEqual(["2026-12-23"]);
  });

  it("não avisa em turno ocupado, bloqueado ou que estouraria o ritmo", () => {
    const museu = atividade({ data: null, turno_preferido: "tarde" });
    const avisos = avisosDeTurnoLivre({
      viagem,
      atividades: [
        museu,
        // dia 22 já tem dois turnos ocupados com ritmo Equilibrado
        atividade({ data: "2026-12-22", turno: "manha" }),
        atividade({ data: "2026-12-22", turno: "noite" }),
      ],
      bloqueados: [{ data: "2026-12-23", turno: "tarde" }],
      agora: DIA_22_AS_10H,
    });
    expect(avisos).toEqual([]);
  });

  it("Agora não dispensa o item só naquele dia e turno", () => {
    const praia = atividade({ data: null, turno_preferido: "tarde" });
    const museu = atividade({ data: null, turno_preferido: "tarde" });
    const avisos = avisosDeTurnoLivre({ viagem, atividades: [praia, museu], bloqueados: [], agora: DIA_22_AS_10H });

    const semPraiaHoje = semAsDispensadas(
      avisos,
      new Set([chaveDaSugestao(praia, { data: "2026-12-22", turno: "tarde" })]),
    );
    expect(semPraiaHoje).toEqual([
      { data: "2026-12-22", turno: "tarde", atividades: [museu] },
      { data: "2026-12-23", turno: "tarde", atividades: [praia, museu] },
    ]);

    const nenhumaHoje = new Set([
      chaveDaSugestao(praia, { data: "2026-12-22", turno: "tarde" }),
      chaveDaSugestao(museu, { data: "2026-12-22", turno: "tarde" }),
    ]);
    expect(semAsDispensadas(avisos, nenhumaHoje).map((aviso) => aviso.data)).toEqual(["2026-12-23"]);
  });

  it("sem turno preferido, não avisa", () => {
    const avisos = avisosDeTurnoLivre({
      viagem,
      atividades: [atividade({ data: null })],
      bloqueados: [],
      agora: DIA_22_AS_10H,
    });
    expect(avisos).toEqual([]);
  });
});
