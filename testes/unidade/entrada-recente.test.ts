import { describe, expect, it } from "vitest";
import { entrouHaPouco, horaDaUltimaEntrada, MINUTOS_DA_ENTRADA_RECENTE } from "@/servidor/entrada-recente";

const AGORA = new Date("2026-12-14T15:00:00Z");
const segundos = (data: Date) => Math.floor(data.getTime() / 1000);
const minutosAtras = (minutos: number) => segundos(new Date(AGORA.getTime() - minutos * 60_000));

describe("a entrada recente para apagar a conta", () => {
  it("vale a entrada mais recente, de qualquer forma de entrar", () => {
    const amr = [
      { method: "password", timestamp: minutosAtras(60) },
      { method: "oauth", timestamp: minutosAtras(2) },
    ];
    expect(horaDaUltimaEntrada(amr)).toBe(minutosAtras(2));
    expect(entrouHaPouco(amr, AGORA)).toBe(true);
  });

  it(`até ${MINUTOS_DA_ENTRADA_RECENTE} minutos depois de entrar, sim; depois, não`, () => {
    const entrada = (minutos: number) => [{ method: "password", timestamp: minutosAtras(minutos) }];
    expect(entrouHaPouco(entrada(MINUTOS_DA_ENTRADA_RECENTE), AGORA)).toBe(true);
    expect(entrouHaPouco(entrada(MINUTOS_DA_ENTRADA_RECENTE + 1), AGORA)).toBe(false);
  });

  it("sem a hora no token, vale como antiga: pede para entrar de novo", () => {
    for (const amr of [undefined, null, [], ["password"], [{ method: "password" }], "password"]) {
      expect(horaDaUltimaEntrada(amr)).toBeNull();
      expect(entrouHaPouco(amr, AGORA)).toBe(false);
    }
  });
});
