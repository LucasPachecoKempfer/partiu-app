import { beforeEach, describe, expect, it, vi } from "vitest";
import { destinoDepoisDeEntrar, lembrarDeVoltarParaAConta } from "@/servidor/volta-para-a-conta";

// Os cookies do pedido, num Map: o que uma ação grava, a próxima lê.
const cookiesDoNavegador = vi.hoisted(() => new Map<string, string>());

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (nome: string) => (cookiesDoNavegador.has(nome) ? { value: cookiesDoNavegador.get(nome) } : undefined),
    set: (nome: string, valor: string) => cookiesDoNavegador.set(nome, valor),
    delete: (nome: string) => cookiesDoNavegador.delete(nome),
  }),
}));

describe("a volta para Perfil e conta depois de entrar de novo", () => {
  beforeEach(() => {
    cookiesDoNavegador.clear();
  });

  it("sem ter saído para entrar de novo, entrar abre o Início", async () => {
    expect(await destinoDepoisDeEntrar()).toBe("/");
  });

  it("quem saiu para entrar de novo volta para Perfil e conta, uma vez só", async () => {
    await lembrarDeVoltarParaAConta();
    expect(await destinoDepoisDeEntrar()).toBe("/conta");
    expect(await destinoDepoisDeEntrar()).toBe("/");
  });

  it("o cookie só diz sim: um valor trocado não vira endereço", async () => {
    cookiesDoNavegador.set("partiu-voltar-para-a-conta", "https://site-malicioso.example");
    expect(await destinoDepoisDeEntrar()).toBe("/");
  });
});
