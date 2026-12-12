import { describe, expect, it } from "vitest";
import { ehPaginaDoPlanejador, precisaPassarPorEntrar } from "@/servidor/escolha-de-entrada";

describe("as páginas do planejador", () => {
  it("são o Início, o Cronograma, Destinos e Configurar férias", () => {
    for (const caminho of ["/", "/cronograma", "/destinos", "/ferias"]) {
      expect(ehPaginaDoPlanejador(caminho)).toBe(true);
    }
  });

  it("não incluem as telas de conta, o guia visual nem endereços parecidos", () => {
    for (const caminho of ["/entrar", "/criar-conta", "/confirmar", "/guia-visual", "/cronogramas", "/ferias-velhas"]) {
      expect(ehPaginaDoPlanejador(caminho)).toBe(false);
    }
  });
});

describe("a primeira tela", () => {
  const primeiraVisita = { caminho: "/", temSessao: false, escolheuSemConta: false };

  it("é Entrar para quem nunca entrou nem escolheu seguir sem conta", () => {
    expect(precisaPassarPorEntrar(primeiraVisita)).toBe(true);
    expect(precisaPassarPorEntrar({ ...primeiraVisita, caminho: "/cronograma" })).toBe(true);
  });

  it("é o planejador para quem já entrou na conta", () => {
    expect(precisaPassarPorEntrar({ ...primeiraVisita, temSessao: true })).toBe(false);
  });

  it("é o planejador para quem escolheu Usar sem conta", () => {
    expect(precisaPassarPorEntrar({ ...primeiraVisita, escolheuSemConta: true })).toBe(false);
  });

  it("não desvia quem abre as próprias telas de conta", () => {
    expect(precisaPassarPorEntrar({ ...primeiraVisita, caminho: "/entrar" })).toBe(false);
    expect(precisaPassarPorEntrar({ ...primeiraVisita, caminho: "/confirmar" })).toBe(false);
  });
});
