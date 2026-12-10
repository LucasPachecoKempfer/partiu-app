import { describe, expect, it } from "vitest";
import {
  dataComDiaDaSemana,
  dataCurta,
  dataExiste,
  dataNoFuso,
  diasEntre,
  periodoDaViagem,
  quantidadeDeDias,
  somarDias,
} from "@/dominio/datas";

describe("datas da viagem", () => {
  it("dataExiste confere o formato e se o dia existe no calendário", () => {
    expect(dataExiste("2026-12-19")).toBe(true);
    expect(dataExiste("2028-02-29")).toBe(true); // ano bissexto
    expect(dataExiste("2026-02-29")).toBe(false);
    expect(dataExiste("2026-02-30")).toBe(false);
    expect(dataExiste("2026-13-01")).toBe(false);
    expect(dataExiste("19/12/2026")).toBe(false);
    expect(dataExiste("")).toBe(false);
  });

  it("19/12 a 03/01 dá 16 dias, virando o ano", () => {
    const dias = diasEntre("2026-12-19", "2027-01-03");
    expect(dias).toHaveLength(16);
    expect(dias[0]).toBe("2026-12-19");
    expect(dias[12]).toBe("2026-12-31");
    expect(dias[13]).toBe("2027-01-01");
  });

  it("viagem de um dia tem um dia", () => {
    expect(diasEntre("2026-12-19", "2026-12-19")).toEqual(["2026-12-19"]);
  });

  it("soma e subtrai dias", () => {
    expect(somarDias("2026-12-31", 1)).toBe("2027-01-01");
    expect(somarDias("2027-01-01", -1)).toBe("2026-12-31");
    expect(somarDias("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("o dia vem do fuso da viagem, não do computador", () => {
    const instante = new Date("2026-12-23T01:00:00Z"); // 22:00 do dia 22 em São Paulo
    expect(dataNoFuso(instante, "America/Sao_Paulo")).toBe("2026-12-22");
    expect(dataNoFuso(instante, "UTC")).toBe("2026-12-23");
  });

  it("conta os dias da viagem", () => {
    expect(quantidadeDeDias("2026-12-19", "2027-01-03")).toBe(16);
    expect(quantidadeDeDias("2026-12-19", "2026-12-19")).toBe(1);
  });

  it("escreve as datas como no protótipo, sem ponto de abreviação", () => {
    expect(dataComDiaDaSemana("2026-12-19")).toBe("sáb, 19 de dez");
    expect(dataComDiaDaSemana("2027-01-03")).toBe("dom, 3 de jan");
    expect(dataCurta("2026-12-25")).toBe("25 de dez");
    expect(periodoDaViagem("2026-12-19", "2027-01-03")).toBe("sáb, 19 de dez a dom, 3 de jan, 16 dias");
    expect(periodoDaViagem("2026-12-19", "2026-12-19")).toBe("sáb, 19 de dez a sáb, 19 de dez, 1 dia");
  });

  it("ano de dois dígitos continua no ano certo (o campo manda 0020 enquanto se digita)", () => {
    expect(somarDias("0020-12-31", 1)).toBe("0021-01-01");
    expect(quantidadeDeDias("0020-12-19", "0020-12-25")).toBe(7);
  });

  it("recusa data fora do formato", () => {
    expect(() => somarDias("19/12/2026", 1)).toThrow();
  });
});
