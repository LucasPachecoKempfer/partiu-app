import { describe, expect, it } from "vitest";
import {
  cartaoFicouParaTras,
  deveFicarParaTras,
  diaCorrente,
  queFicaramParaTras,
} from "@/dominio/ficou-para-tras";
import type { AtividadeNoPlano, ViagemNoPlano } from "@/dominio/plano";

const FUSO = "America/Sao_Paulo";
const MADRUGADA_DO_23 = new Date("2026-12-23T05:30:00Z"); // 2h30 em São Paulo
const QUATRO_DA_MANHA_DO_23 = new Date("2026-12-23T07:00:00Z"); // 4h em São Paulo

const viagem: ViagemNoPlano = {
  data_inicio: "2026-12-19",
  data_fim: "2027-01-03",
  ritmo: 2,
  fuso: FUSO,
};

function atividade(campos: Partial<AtividadeNoPlano>): AtividadeNoPlano {
  return {
    id: crypto.randomUUID(),
    data: "2026-12-22",
    turno: "noite",
    duracao: "rapidinho",
    estado: "planejada",
    ...campos,
  };
}

describe("diaCorrente", () => {
  it("o dia só vira às 4h no fuso da viagem", () => {
    expect(diaCorrente(MADRUGADA_DO_23, FUSO)).toBe("2026-12-22");
    expect(diaCorrente(QUATRO_DA_MANHA_DO_23, FUSO)).toBe("2026-12-23");
  });
});

describe("Ficou para trás", () => {
  it("a noite do dia 22 ainda vale de madrugada", () => {
    expect(deveFicarParaTras(atividade({}), MADRUGADA_DO_23, FUSO)).toBe(false);
  });

  it("às 4h do dia seguinte, o que não foi feito ficou para trás", () => {
    expect(deveFicarParaTras(atividade({}), QUATRO_DA_MANHA_DO_23, FUSO)).toBe(true);
  });

  it.each([
    ["feita", { estado: "feita" }],
    ["descartada", { estado: "descartada" }],
    ["com data fixa (Ceia de Natal)", { data_fixa: true }],
    ["cópia de Repetir todo dia", { serie_id: "f3b1c2d4-0000-4000-8000-000000000001" }],
    ["em Se der tempo (sem data)", { data: null, turno: null }],
    ["apagada", { apagado_em: "2026-12-22T20:00:00Z" }],
  ] as const)("não vira: %s", (_motivo, campos) => {
    expect(deveFicarParaTras(atividade(campos), QUATRO_DA_MANHA_DO_23, FUSO)).toBe(false);
  });

  it("separa só as que devem mudar", () => {
    const ontem = atividade({});
    const hoje = atividade({ data: "2026-12-23" });
    expect(queFicaramParaTras([ontem, hoje], QUATRO_DA_MANHA_DO_23, FUSO)).toEqual([ontem]);
  });
});

describe("cartão Ficou para trás", () => {
  it("mostra a mais recente primeiro", () => {
    const domingoManha = atividade({ data: "2026-12-20", turno: "manha", estado: "ficou_para_tras" });
    const segundaTarde = atividade({ data: "2026-12-21", turno: "tarde", estado: "ficou_para_tras" });
    const segundaNoite = atividade({ data: "2026-12-21", turno: "noite", estado: "ficou_para_tras" });
    const planejada = atividade({ data: "2026-12-21", turno: "manha" });
    const cartao = cartaoFicouParaTras(
      [domingoManha, segundaTarde, planejada, segundaNoite],
      viagem,
      QUATRO_DA_MANHA_DO_23,
    );
    expect(cartao).toEqual([segundaNoite, segundaTarde, domingoManha]);
  });

  it("some quando a viagem acaba", () => {
    const fim = new Date("2027-01-04T07:00:00Z"); // 4h do dia 04/01 em São Paulo
    const ultimoDia = atividade({ data: "2027-01-03", estado: "ficou_para_tras" });
    expect(cartaoFicouParaTras([ultimoDia], viagem, fim)).toEqual([]);
  });
});
