import { describe, expect, it } from "vitest";
import { dataNoFuso, diasEntre, somarDias } from "@/dominio/datas";

describe("datas da viagem", () => {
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

  it("recusa data fora do formato", () => {
    expect(() => somarDias("19/12/2026", 1)).toThrow();
  });
});
