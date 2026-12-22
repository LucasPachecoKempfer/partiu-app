import { afterEach, describe, expect, it, vi } from "vitest";
import { focoSePerdeu, foiOUltimoToque, marcarToque } from "@/componentes/foco";

// Sem jsdom: um document de mentira, só com o que focoSePerdeu lê.
const corpo = { tagName: "BODY" } as Element;
const elemento = (tagName: string) => ({ tagName }) as Element;

function focoEm(ativo: Element | null) {
  vi.stubGlobal("document", { body: corpo, activeElement: ativo });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("o foco se perdeu", () => {
  it("sem elemento focado, no corpo da página ou na gaveta", () => {
    focoEm(null);
    expect(focoSePerdeu()).toBe(true);
    focoEm(corpo);
    expect(focoSePerdeu()).toBe(true);
    focoEm(elemento("DIALOG"));
    expect(focoSePerdeu()).toBe(true);
  });

  it("num botão, o foco está onde a pessoa pôs", () => {
    focoEm(elemento("BUTTON"));
    expect(focoSePerdeu()).toBe(false);
    expect(focoSePerdeu(null)).toBe(false);
  });

  it("o elemento de passagem conta como perdido; outro elemento não", () => {
    const fio = elemento("DIV");
    focoEm(fio);
    expect(focoSePerdeu(fio)).toBe(true);
    expect(focoSePerdeu(elemento("DIV"))).toBe(false);
  });
});

describe("só o lugar tocado devolve o foco", () => {
  it("vale o último toque, e quem não foi tocado deixa o foco quieto", () => {
    const sugestoes = elemento("ASIDE");
    const linhaDoAssistente = elemento("DIV");
    marcarToque(sugestoes);
    expect(foiOUltimoToque(sugestoes)).toBe(true);
    expect(foiOUltimoToque(linhaDoAssistente)).toBe(false);

    marcarToque(linhaDoAssistente);
    expect(foiOUltimoToque(sugestoes)).toBe(false);
    expect(foiOUltimoToque(linhaDoAssistente)).toBe(true);
  });

  it("um componente que ainda não desenhou nunca foi tocado, nem antes do primeiro toque da página", async () => {
    expect(foiOUltimoToque(null)).toBe(false);
    // O último toque fica guardado no módulo: um módulo novo é a página antes de qualquer toque.
    vi.resetModules();
    const moduloNovo = await import("@/componentes/foco");
    expect(moduloNovo.foiOUltimoToque(null)).toBe(false);
  });
});
