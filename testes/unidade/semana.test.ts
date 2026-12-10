import { describe, expect, it } from "vitest";
import { intervaloDeDatas, nomeCurtoDoDia, numeroDoDia } from "@/dominio/datas";
import {
  contagemDasFerias,
  diaInicial,
  diasDaSemana,
  outraSemana,
  situacaoDoDia,
  temSemanaAntes,
  temSemanaDepois,
  tituloDoDia,
} from "@/dominio/semana";
import { horarioCurto } from "@/dominio/turnos";

// As férias do protótipo: sábado, 19 de dezembro, a domingo, 3 de janeiro. Hoje é quarta, 23.
const RIO = { data_inicio: "2026-12-19", data_fim: "2027-01-03" };
const HOJE = "2026-12-23";

describe("a semana do cronograma", () => {
  it("vai de segunda a domingo, mesmo virando o mês", () => {
    expect(diasDaSemana(HOJE)).toEqual([
      "2026-12-21",
      "2026-12-22",
      "2026-12-23",
      "2026-12-24",
      "2026-12-25",
      "2026-12-26",
      "2026-12-27",
    ]);
    expect(diasDaSemana("2027-01-03")[0]).toBe("2026-12-28"); // domingo fica na semana que começou na segunda
  });

  it("cada dia sabe se passou, se é hoje ou se está fora das férias", () => {
    expect(situacaoDoDia("2026-12-18", HOJE, RIO)).toBe("fora_das_ferias");
    expect(situacaoDoDia("2026-12-22", HOJE, RIO)).toBe("passou");
    expect(situacaoDoDia(HOJE, HOJE, RIO)).toBe("hoje");
    expect(situacaoDoDia("2026-12-24", HOJE, RIO)).toBe("por_vir");
    expect(situacaoDoDia("2027-01-04", HOJE, RIO)).toBe("fora_das_ferias");
  });

  it("abre em hoje; antes das férias no primeiro dia, depois no último", () => {
    expect(diaInicial(RIO, HOJE)).toBe(HOJE);
    expect(diaInicial(RIO, "2026-12-10")).toBe("2026-12-19");
    expect(diaInicial(RIO, "2027-02-01")).toBe("2027-01-03");
  });

  it("troca de semana sem sair das férias", () => {
    expect(outraSemana(HOJE, 1, RIO)).toBe("2026-12-30");
    expect(outraSemana(HOJE, -1, RIO)).toBe("2026-12-19"); // dia 16 é antes das férias
    expect(outraSemana("2026-12-30", 1, RIO)).toBe("2027-01-03");
  });

  it("sabe se há semana antes e depois", () => {
    expect(temSemanaAntes("2026-12-19", RIO)).toBe(false);
    expect(temSemanaAntes(HOJE, RIO)).toBe(true);
    expect(temSemanaDepois(HOJE, RIO)).toBe(true);
    expect(temSemanaDepois("2027-01-03", RIO)).toBe(false);
  });
});

describe("textos do cronograma", () => {
  it("título da semana, com e sem virada de mês", () => {
    expect(intervaloDeDatas("2026-12-21", "2026-12-27")).toBe("21 a 27 de dezembro");
    expect(intervaloDeDatas("2026-12-28", "2027-01-03")).toBe("28 de dezembro a 3 de janeiro");
  });

  it("dia na tira: nome curto sem ponto e número sem zero", () => {
    expect(nomeCurtoDoDia("2026-12-21")).toBe("seg");
    expect(nomeCurtoDoDia("2026-12-26")).toBe("sáb");
    expect(numeroDoDia("2027-01-03")).toBe("3");
  });

  it("título do dia escolhido", () => {
    expect(tituloDoDia(HOJE, HOJE)).toBe("Hoje, quarta-feira");
    expect(tituloDoDia("2026-12-24", HOJE)).toBe("Amanhã, quinta-feira");
    expect(tituloDoDia("2026-12-22", HOJE)).toBe("Ontem, terça-feira");
    expect(tituloDoDia("2026-12-26", HOJE)).toBe("Sábado, 26 de dezembro");
  });

  it("contagem do cartão do destino", () => {
    expect(contagemDasFerias(RIO, HOJE)).toBe("Faltam 11 dias de férias");
    expect(contagemDasFerias(RIO, "2027-01-02")).toBe("Falta 1 dia de férias");
    expect(contagemDasFerias(RIO, "2027-01-03")).toBe("Último dia de férias");
    expect(contagemDasFerias(RIO, "2026-12-18")).toBe("As férias começam amanhã");
    expect(contagemDasFerias(RIO, "2026-12-10")).toBe("Faltam 9 dias para as férias");
    expect(contagemDasFerias(RIO, "2027-01-04")).toBe("As férias acabaram");
  });

  it("horário curto como nos cartões", () => {
    expect(horarioCurto("08:00")).toBe("8h");
    expect(horarioCurto("15:30")).toBe("15h30");
    expect(horarioCurto("20:05")).toBe("20h05");
  });
});
