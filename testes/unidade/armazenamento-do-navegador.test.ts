import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { comoNoNavegador } from "../apoio/como-no-navegador";

// Com os cookies bloqueados para o site, o navegador lança um erro já ao tocar no localStorage.
// Sem a proteção, isso derruba o site inteiro: o layout raiz aplica o tamanho do texto em toda
// página (AcertarTamanhoDoTexto).
function bloquearOArmazenamento() {
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      throw new DOMException("O acesso ao armazenamento foi negado", "SecurityError");
    },
  });
}

/** Um localStorage que funciona; com `cotaCheia`, a leitura continua e a gravação falha. */
function armazenamentoQueFunciona() {
  const guardado = new Map<string, string>();
  const estado = { cotaCheia: false };
  vi.stubGlobal("localStorage", {
    getItem: (chave: string) => guardado.get(chave) ?? null,
    setItem: (chave: string, valor: string) => {
      if (estado.cotaCheia) throw new DOMException("A cota do armazenamento acabou", "QuotaExceededError");
      guardado.set(chave, valor);
    },
  });
  return estado;
}

/** Um window que guarda quem ouve cada evento, para o teste disparar o "storage" de outra aba. */
function janelaComOuvintes() {
  const ouvintes = new Map<string, (evento: unknown) => void>();
  vi.stubGlobal("window", {
    dispatchEvent: vi.fn(),
    addEventListener: (tipo: string, ouvinte: (evento: unknown) => void) => ouvintes.set(tipo, ouvinte),
    removeEventListener: vi.fn(),
  });
  return { outraAbaMudou: (chave: string | null) => ouvintes.get("storage")?.({ key: chave }) };
}

const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");

beforeEach(() => {
  // Cada teste começa com os módulos do zero: a escolha não guardada e os avisos já dados ficam
  // em variáveis deles.
  vi.resetModules();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubGlobal("document", { documentElement: { setAttribute: vi.fn(), removeAttribute: vi.fn() } });
  vi.stubGlobal("window", { dispatchEvent: vi.fn() });
});

afterEach(() => {
  vi.doUnmock("react");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  if (original) Object.defineProperty(globalThis, "localStorage", original);
  else Reflect.deleteProperty(globalThis, "localStorage");
});

describe("armazenamento do navegador", () => {
  it("com o armazenamento bloqueado, a leitura dá null e a gravação diz que não guardou, sem lançar erro", async () => {
    bloquearOArmazenamento();
    const { guardarNoNavegador, lerDoNavegador } = await import("@/ganchos/armazenamento-do-navegador");
    expect(lerDoNavegador("partiu:teste")).toBeNull();
    expect(guardarNoNavegador("partiu:teste", "1")).toBe(false);
  });

  it("avisa no console uma vez por chave, operação e tipo de erro, mesmo lendo a cada renderização", async () => {
    bloquearOArmazenamento();
    const { guardarNoNavegador, lerDoNavegador } = await import("@/ganchos/armazenamento-do-navegador");
    lerDoNavegador("partiu:a");
    lerDoNavegador("partiu:a");
    lerDoNavegador("partiu:b");
    guardarNoNavegador("partiu:a", "1");
    expect(console.warn).toHaveBeenCalledTimes(3);
  });

  it("avisa de novo quando a mesma chave falha por outro motivo, como a cota cheia depois do bloqueio", async () => {
    const armazenamento = armazenamentoQueFunciona();
    const { guardarNoNavegador } = await import("@/ganchos/armazenamento-do-navegador");
    armazenamento.cotaCheia = true;
    guardarNoNavegador("partiu:a", "1");
    guardarNoNavegador("partiu:a", "1");
    bloquearOArmazenamento();
    guardarNoNavegador("partiu:a", "1");
    expect(console.warn).toHaveBeenCalledTimes(2);
  });

  it("com o armazenamento funcionando, lê o que guardou", async () => {
    armazenamentoQueFunciona();
    const { guardarNoNavegador, lerDoNavegador } = await import("@/ganchos/armazenamento-do-navegador");
    expect(guardarNoNavegador("partiu:teste", "1")).toBe(true);
    expect(lerDoNavegador("partiu:teste")).toBe("1");
  });

  it("a lista do Agora não abre vazia com o armazenamento bloqueado, sem quebrar a tela", async () => {
    bloquearOArmazenamento();
    const { useListaNoNavegador } = await import("@/ganchos/useListaNoNavegador");
    function Lista() {
      const [itens] = useListaNoNavegador("partiu-agora-nao-1", z.array(z.string()), 10);
      return createElement("span", null, itens.size);
    }
    expect(renderToString(createElement(Lista))).toBe("<span>0</span>");
  });
});

describe("tamanho do texto", () => {
  it("com o armazenamento bloqueado, o layout aplica o tamanho padrão sem quebrar a página", async () => {
    bloquearOArmazenamento();
    const { aplicarTamanhoGuardado } = await import("@/ganchos/useTamanhoDoTexto");
    expect(() => aplicarTamanhoGuardado()).not.toThrow();
    expect(document.documentElement.removeAttribute).toHaveBeenCalledWith("data-texto");
  });

  it("com o armazenamento bloqueado, abre no padrão e o botão Aa continua funcionando nesta aba", async () => {
    bloquearOArmazenamento();
    const { guardarTamanhoDoTexto, lerTamanhoGuardado } = await import("@/ganchos/useTamanhoDoTexto");
    expect(lerTamanhoGuardado()).toBe("100");
    expect(() => guardarTamanhoDoTexto("130")).not.toThrow();
    expect(lerTamanhoGuardado()).toBe("130");
    expect(document.documentElement.setAttribute).toHaveBeenCalledWith("data-texto", "130");
  });

  it("com o armazenamento funcionando, o tamanho fica guardado no navegador", async () => {
    armazenamentoQueFunciona();
    const { guardarTamanhoDoTexto, lerTamanhoGuardado } = await import("@/ganchos/useTamanhoDoTexto");
    guardarTamanhoDoTexto("115");
    expect(localStorage.getItem("partiu:tamanho-texto")).toBe("115");
    expect(lerTamanhoGuardado()).toBe("115");
  });

  it("com a cota cheia, a escolha nova vale mais que o tamanho velho guardado", async () => {
    const armazenamento = armazenamentoQueFunciona();
    const { guardarTamanhoDoTexto, lerTamanhoGuardado } = await import("@/ganchos/useTamanhoDoTexto");
    guardarTamanhoDoTexto("115");
    armazenamento.cotaCheia = true;
    guardarTamanhoDoTexto("130");
    expect(lerTamanhoGuardado()).toBe("130");
  });

  it("quando a gravação volta a funcionar, vale de novo o que está guardado", async () => {
    const armazenamento = armazenamentoQueFunciona();
    const { guardarTamanhoDoTexto, lerTamanhoGuardado } = await import("@/ganchos/useTamanhoDoTexto");
    armazenamento.cotaCheia = true;
    guardarTamanhoDoTexto("130");
    armazenamento.cotaCheia = false;
    guardarTamanhoDoTexto("115");
    expect(lerTamanhoGuardado()).toBe("115");
  });
});

describe("tamanho do texto em outra aba", () => {
  /** Esta aba não conseguiu guardar 130 (cota cheia) e assinou os eventos, como o React faria. */
  async function abaComEscolhaNaoGuardada() {
    const armazenamento = armazenamentoQueFunciona();
    const janela = janelaComOuvintes();
    comoNoNavegador();
    const modulo = await import("@/ganchos/useTamanhoDoTexto");
    modulo.useTamanhoDoTexto();
    armazenamento.cotaCheia = true;
    modulo.guardarTamanhoDoTexto("130");
    armazenamento.cotaCheia = false;
    return { ...janela, lerTamanhoGuardado: modulo.lerTamanhoGuardado };
  }

  it("quando outra aba guarda o tamanho, a escolha que esta aba não conseguiu guardar deixa de valer", async () => {
    const aba = await abaComEscolhaNaoGuardada();
    localStorage.setItem("partiu:tamanho-texto", "115"); // a outra aba grava
    aba.outraAbaMudou("partiu:tamanho-texto");
    expect(aba.lerTamanhoGuardado()).toBe("115");
  });

  it("quando outra aba apaga o localStorage, a escolha que esta aba não conseguiu guardar deixa de valer", async () => {
    const aba = await abaComEscolhaNaoGuardada();
    aba.outraAbaMudou(null);
    expect(aba.lerTamanhoGuardado()).toBe("100");
  });

  it("uma mudança de outra chave em outra aba não apaga a escolha que esta aba não conseguiu guardar", async () => {
    const aba = await abaComEscolhaNaoGuardada();
    aba.outraAbaMudou("partiu-agora-nao-1");
    expect(aba.lerTamanhoGuardado()).toBe("130");
  });
});
