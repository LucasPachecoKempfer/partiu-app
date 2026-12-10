import { describe, expect, it } from "vitest";
import { somarDias } from "@/dominio/datas";
import {
  DIAS_MAXIMOS_DA_VIAGEM,
  dentroDasDatas,
  PRIMEIRA_DATA_ACEITA,
  problemaNasDatas,
  ULTIMA_DATA_ACEITA,
} from "@/dominio/periodo";

describe("datas da viagem", () => {
  it("aceita ida e volta normais, inclusive viagem de um dia", () => {
    expect(problemaNasDatas("2026-12-19", "2027-01-03")).toBeNull();
    expect(problemaNasDatas("2026-12-19", "2026-12-19")).toBeNull();
  });

  it("pede as duas datas", () => {
    expect(problemaNasDatas("", "2027-01-03")).toBe("faltam");
    expect(problemaNasDatas("2026-12-19", "")).toBe("faltam");
  });

  it("data que não existe no calendário conta como faltando", () => {
    expect(problemaNasDatas("2026-02-30", "2026-03-05")).toBe("faltam");
  });

  it("recusa volta antes da ida", () => {
    expect(problemaNasDatas("2026-12-19", "2026-12-01")).toBe("volta_antes_da_ida");
  });

  it("recusa ano digitado pela metade ou absurdo", () => {
    expect(problemaNasDatas("0020-12-19", "2027-01-03")).toBe("fora_do_alcance");
    expect(problemaNasDatas("2026-12-19", "2262-01-03")).toBe("fora_do_alcance");
  });

  it("aceita a primeira e a última data da faixa, e nada antes", () => {
    expect(problemaNasDatas(PRIMEIRA_DATA_ACEITA, "2000-01-10")).toBeNull();
    expect(problemaNasDatas("2100-12-20", ULTIMA_DATA_ACEITA)).toBeNull();
    expect(problemaNasDatas("1999-12-31", "2000-01-05")).toBe("fora_do_alcance");
  });

  it(`recusa viagem com mais de ${DIAS_MAXIMOS_DA_VIAGEM} dias`, () => {
    const inicio = "2026-12-19";
    expect(problemaNasDatas(inicio, somarDias(inicio, DIAS_MAXIMOS_DA_VIAGEM - 1))).toBeNull();
    expect(problemaNasDatas(inicio, somarDias(inicio, DIAS_MAXIMOS_DA_VIAGEM))).toBe("longa_demais");
  });
});

describe("dentroDasDatas", () => {
  const ceia = { data: "2026-12-24" };
  const vespera = { data: "2026-12-18" };
  const ida = { data: "2026-12-19" };
  const volta = { data: "2027-01-03" };
  const depois = { data: "2027-01-04" };
  const itens = [vespera, ida, ceia, volta, depois];

  it("guarda o que cai entre a ida e a volta, contando as duas", () => {
    expect(dentroDasDatas(itens, "2026-12-19", "2027-01-03")).toEqual([ida, ceia, volta]);
  });

  it("com datas inválidas não guarda nada", () => {
    expect(dentroDasDatas(itens, "", "2027-01-03")).toEqual([]);
    expect(dentroDasDatas(itens, "2027-01-03", "2026-12-19")).toEqual([]);
  });

  it("não mexe na lista recebida", () => {
    dentroDasDatas(itens, "2026-12-24", "2026-12-24");
    expect(itens).toEqual([vespera, ida, ceia, volta, depois]);
  });
});
