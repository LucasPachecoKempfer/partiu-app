import { describe, expect, it } from "vitest";
import { mesPorExtenso, nomeDoMes } from "@/dominio/datas";
import {
  mesQueMostraODia,
  primeiroDoMes,
  semanasDoMes,
  somarMeses,
  temMesAntes,
  temMesDepois,
  type DiaNoMes,
} from "@/dominio/mes";

// As férias do protótipo: sábado, 19 de dezembro, a domingo, 3 de janeiro. Hoje é quarta, 23.
const RIO = { data_inicio: "2026-12-19", data_fim: "2027-01-03" };
const HOJE = "2026-12-23";
const DEZEMBRO = "2026-12-01";
const JANEIRO = "2027-01-01";

function diaDoCalendario(mes: string, data: string, diaAberto = HOJE): DiaNoMes {
  const dia = semanasDoMes(mes, { viagem: RIO, hoje: HOJE, diaAberto })
    .flat()
    .find((celula) => celula.data === data && celula.doMes);
  if (!dia) throw new Error(`${data} não está em ${mes}`);
  return dia;
}

describe("os meses do calendário", () => {
  it("são guardados pelo primeiro dia e andam virando o ano", () => {
    expect(primeiroDoMes(HOJE)).toBe(DEZEMBRO);
    expect(somarMeses(DEZEMBRO, 1)).toBe(JANEIRO);
    expect(somarMeses(JANEIRO, -1)).toBe(DEZEMBRO);
    expect(somarMeses(DEZEMBRO, -11)).toBe("2026-01-01");
    expect(somarMeses(DEZEMBRO, 13)).toBe("2028-01-01");
  });

  it("têm nome por extenso, sem ponto", () => {
    expect(mesPorExtenso(DEZEMBRO)).toBe("dezembro de 2026");
    expect(nomeDoMes("2027-03-01")).toBe("março");
  });

  it("andam livres, fora das férias também, de janeiro de 2000 a dezembro de 2100", () => {
    expect(temMesAntes(DEZEMBRO)).toBe(true);
    expect(temMesDepois(JANEIRO)).toBe(true);
    expect(temMesAntes("2000-01-01")).toBe(false);
    expect(temMesAntes("2000-02-01")).toBe(true);
    expect(temMesDepois("2100-12-01")).toBe(false);
    expect(temMesDepois("2100-11-01")).toBe(true);
  });

  it("vão junto quando o dia escolhido sai dos dois meses mostrados", () => {
    expect(mesQueMostraODia("2026-11-01", "2026-12-28")).toBe("2026-11-01"); // dezembro já aparece
    expect(mesQueMostraODia("2026-11-01", "2027-01-05")).toBe(JANEIRO);
    expect(mesQueMostraODia(JANEIRO, "2026-11-25")).toBe("2026-11-01");
    expect(mesQueMostraODia("2026-03-01", HOJE)).toBe(DEZEMBRO); // o mês tinha ido longe das férias
  });

  it("no celular, com um mês só na tela, vão junto assim que o dia passa para o mês seguinte", () => {
    expect(mesQueMostraODia(DEZEMBRO, "2027-01-02", 1)).toBe(JANEIRO);
    expect(mesQueMostraODia(DEZEMBRO, "2026-12-28", 1)).toBe(DEZEMBRO);
  });
});

describe("o calendário do mês", () => {
  it("vai de segunda a domingo e completa as pontas com os meses vizinhos", () => {
    const semanas = semanasDoMes(DEZEMBRO, { viagem: RIO, hoje: HOJE, diaAberto: HOJE });
    expect(semanas).toHaveLength(5);
    expect(semanas[0][0]).toMatchObject({ data: "2026-11-30", doMes: false });
    expect(semanas[0][1]).toMatchObject({ data: DEZEMBRO, doMes: true });
    expect(semanas[4][6]).toMatchObject({ data: "2027-01-03", doMes: false });
  });

  it("mostra seis semanas quando o mês pede", () => {
    // Agosto de 2026 começa num sábado e tem 31 dias.
    expect(semanasDoMes("2026-08-01", { viagem: RIO, hoje: HOJE, diaAberto: HOJE })).toHaveLength(6);
  });

  it("marca as férias, o que já passou, hoje e os dias da ida e da volta", () => {
    expect(diaDoCalendario(DEZEMBRO, "2026-12-18").situacao).toBe("fora_das_ferias");
    expect(diaDoCalendario(DEZEMBRO, "2026-12-19")).toMatchObject({ situacao: "passou", idaOuVolta: true });
    expect(diaDoCalendario(DEZEMBRO, HOJE).situacao).toBe("hoje");
    expect(diaDoCalendario(DEZEMBRO, "2026-12-28")).toMatchObject({ situacao: "por_vir", idaOuVolta: false });
    expect(diaDoCalendario(JANEIRO, "2027-01-03")).toMatchObject({ situacao: "por_vir", idaOuVolta: true });
  });

  it("arredonda a faixa nas pontas das férias, da semana e do mês", () => {
    expect(diaDoCalendario(DEZEMBRO, "2026-12-19")).toMatchObject({ comecoDaFaixa: true, fimDaFaixa: false });
    expect(diaDoCalendario(DEZEMBRO, "2026-12-20")).toMatchObject({ comecoDaFaixa: false, fimDaFaixa: true });
    expect(diaDoCalendario(DEZEMBRO, "2026-12-31")).toMatchObject({ comecoDaFaixa: false, fimDaFaixa: true });
    expect(diaDoCalendario(JANEIRO, JANEIRO)).toMatchObject({ comecoDaFaixa: true, fimDaFaixa: false });
    expect(diaDoCalendario(JANEIRO, "2027-01-03").fimDaFaixa).toBe(true);
  });

  it("contorna a semana aberta só nos dias deste mês", () => {
    expect(diaDoCalendario(DEZEMBRO, "2026-12-21")).toMatchObject({
      naSemanaAberta: true,
      comecoDaSemanaAberta: true,
      fimDaSemanaAberta: false,
    });
    expect(diaDoCalendario(DEZEMBRO, "2026-12-27").fimDaSemanaAberta).toBe(true);
    expect(diaDoCalendario(DEZEMBRO, "2026-12-28").naSemanaAberta).toBe(false);

    // A semana de 28/12 a 3/1 vira o mês: em dezembro o contorno fecha no dia 31.
    expect(diaDoCalendario(DEZEMBRO, "2026-12-31", "2027-01-02").fimDaSemanaAberta).toBe(true);
    expect(diaDoCalendario(JANEIRO, JANEIRO, "2027-01-02").comecoDaSemanaAberta).toBe(true);
  });
});
