import { describe, expect, it } from "vitest";
import { emQueDiaDasFerias, saudacao, turnoFeito } from "@/dominio/inicio";

const SAO_PAULO = "America/Sao_Paulo";
// As férias do protótipo: 19 de dezembro a 3 de janeiro, 16 dias.
const RIO = { data_inicio: "2026-12-19", data_fim: "2027-01-03" };

describe("saudacao", () => {
  it.each([
    ["04:59", "Boa noite"],
    ["05:00", "Bom dia"],
    ["11:59", "Bom dia"],
    ["12:00", "Boa tarde"],
    ["18:59", "Boa tarde"],
    ["19:00", "Boa noite"],
  ])("às %s, no fuso da viagem, diz %s", (horario, esperada) => {
    // São Paulo fica em UTC-3: 05:00 lá é 08:00 em UTC.
    const instante = new Date(`2026-12-23T${horario}:00-03:00`);
    expect(saudacao(instante, SAO_PAULO)).toBe(esperada);
  });

  it("com conta, chama a pessoa pelo primeiro nome", () => {
    const tarde = new Date("2026-12-23T15:00:00-03:00");
    expect(saudacao(tarde, SAO_PAULO, "Bia")).toBe("Boa tarde, Bia");
    expect(saudacao(tarde, SAO_PAULO, null)).toBe("Boa tarde");
  });
});

describe("emQueDiaDasFerias", () => {
  it("conta o dia de hoje entre os dias das férias", () => {
    expect(emQueDiaDasFerias(RIO, "2026-12-19")).toBe("Dia 1 de 16 das férias.");
    expect(emQueDiaDasFerias(RIO, "2026-12-23")).toBe("Dia 5 de 16 das férias.");
    expect(emQueDiaDasFerias(RIO, "2027-01-03")).toBe("Dia 16 de 16 das férias.");
  });

  it("antes e depois das férias, usa a contagem do cartão do destino", () => {
    expect(emQueDiaDasFerias(RIO, "2026-12-15")).toBe("Faltam 4 dias para as férias.");
    expect(emQueDiaDasFerias(RIO, "2027-01-04")).toBe("As férias acabaram.");
  });
});

describe("turnoFeito", () => {
  it("só quando o turno tem atividade e todas foram feitas", () => {
    expect(turnoFeito([])).toBe(false);
    expect(turnoFeito([{ estado: "feita" }, { estado: "planejada" }])).toBe(false);
    expect(turnoFeito([{ estado: "feita" }, { estado: "feita" }])).toBe(true);
  });
});
