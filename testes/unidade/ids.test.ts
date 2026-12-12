import { describe, expect, it } from "vitest";
import { novoId, type GeradorAleatorio } from "@/dominio/ids";
import { id as esquemaDoId } from "@/esquemas/comum";

const FORMATO_UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** Como o crypto de uma página sem HTTPS (o celular pelo IP da rede de casa): sem randomUUID. */
const semRandomUUID: GeradorAleatorio = { getRandomValues: crypto.getRandomValues.bind(crypto) };

/** Sempre os mesmos bytes, para conferir o texto montado. */
function bytesFixos(valor: number): GeradorAleatorio {
  return {
    getRandomValues<Lista extends ArrayBufferView | null>(lista: Lista): Lista {
      if (lista instanceof Uint8Array) lista.fill(valor);
      return lista;
    },
  };
}

describe("ids gerados no aparelho", () => {
  it("usa o randomUUID quando a página tem (HTTPS ou localhost)", () => {
    const comRandomUUID: GeradorAleatorio = {
      ...semRandomUUID,
      randomUUID: () => "8c6f7f0e-3b0a-4a51-9a0e-2f8f3f1d2a11",
    };
    expect(novoId(comRandomUUID)).toBe("8c6f7f0e-3b0a-4a51-9a0e-2f8f3f1d2a11");
  });

  it("sem randomUUID, monta um UUID v4 que os esquemas aceitam", () => {
    const gerado = novoId(semRandomUUID);
    expect(gerado).toMatch(FORMATO_UUID_V4);
    expect(esquemaDoId.safeParse(gerado).success).toBe(true);
  });

  it("marca a versão 4 e a variante RFC, sejam quais forem os bytes", () => {
    expect(novoId(bytesFixos(0x00))).toBe("00000000-0000-4000-8000-000000000000");
    expect(novoId(bytesFixos(0xff))).toBe("ffffffff-ffff-4fff-bfff-ffffffffffff");
  });

  it("sem randomUUID, não repete", () => {
    const gerados = new Set(Array.from({ length: 1000 }, () => novoId(semRandomUUID)));
    expect(gerados.size).toBe(1000);
  });
});
