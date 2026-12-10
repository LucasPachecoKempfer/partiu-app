import { describe, expect, it } from "vitest";
import { horarioNoFuso, turnoDeAgora, turnoDoHorario } from "@/dominio/turnos";

describe("turnoDoHorario", () => {
  it.each([
    ["07:30", "manha"],
    ["11:59", "manha"],
    ["12:00", "tarde"],
    ["12:30", "tarde"],
    ["18:59", "tarde"],
    ["19:00", "noite"],
    ["23:45", "noite"],
  ] as const)("%s cai em %s", (horario, turno) => {
    expect(turnoDoHorario(horario)).toBe(turno);
  });

  it("recusa horário fora do formato HH:MM", () => {
    expect(() => turnoDoHorario("25:00")).toThrow();
    expect(() => turnoDoHorario("9h")).toThrow();
  });
});

describe("turnoDeAgora", () => {
  it("usa o fuso da viagem, não o do computador", () => {
    // 17:30 UTC = 14:30 em São Paulo (UTC-3)
    const instante = new Date("2026-12-22T17:30:00Z");
    expect(horarioNoFuso(instante, "America/Sao_Paulo")).toBe("14:30");
    expect(turnoDeAgora(instante, "America/Sao_Paulo")).toBe("tarde");
  });

  it("à noite em São Paulo já é madrugada em UTC", () => {
    const instante = new Date("2026-12-23T00:30:00Z"); // 21:30 do dia 22 em SP
    expect(turnoDeAgora(instante, "America/Sao_Paulo")).toBe("noite");
  });
});
