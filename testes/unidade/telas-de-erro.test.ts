import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { comoNoNavegador } from "../apoio/como-no-navegador";

beforeEach(() => {
  // Cada teste importa os módulos do zero, para o mock do react valer só onde foi pedido.
  vi.resetModules();
});

afterEach(() => {
  vi.doUnmock("react");
  vi.doUnmock("@/app/fontes");
  vi.unstubAllGlobals();
});

// Com os cookies bloqueados, a sessão e o "Usar sem conta" se perdem, e a pessoa voltava para
// Entrar sem saber por quê.
describe("aviso dos cookies bloqueados", () => {
  it("no servidor o aviso não aparece, para não desencontrar da hidratação", async () => {
    vi.stubGlobal("navigator", { cookieEnabled: false });
    const { AvisoDeCookiesBloqueados } = await import("@/app/(conta)/pecas");
    expect(renderToString(createElement(AvisoDeCookiesBloqueados, { paraQue: "para entrar" }))).toBe("");
  });

  it("no navegador com cookies bloqueados, avisa e diz para que eles servem", async () => {
    vi.stubGlobal("navigator", { cookieEnabled: false });
    comoNoNavegador();
    const { AvisoDeCookiesBloqueados } = await import("@/app/(conta)/pecas");
    const html = renderToString(createElement(AvisoDeCookiesBloqueados, { paraQue: "para entrar na conta" }));
    expect(html).toContain("bloqueando os cookies");
    expect(html).toContain("que são necessários para entrar na conta.");
  });

  it("no navegador com cookies liberados, não avisa nada", async () => {
    vi.stubGlobal("navigator", { cookieEnabled: true });
    comoNoNavegador();
    const { AvisoDeCookiesBloqueados } = await import("@/app/(conta)/pecas");
    expect(renderToString(createElement(AvisoDeCookiesBloqueados, { paraQue: "para entrar" }))).toBe("");
  });
});

describe("tela de erro do site", () => {
  async function desenharErro(erro: unknown) {
    // O next/font não roda fora do Next; o globals.css vira um módulo vazio sozinho.
    vi.doMock("@/app/fontes", () => ({ CLASSES_DO_HTML: "", CLASSES_DO_BODY: "" }));
    const { default: ErroNoSite } = await import("@/app/global-error");
    return renderToString(createElement(ErroNoSite, { error: erro }));
  }

  it("mostra o código do erro que veio do servidor, para achar no log da Vercel", async () => {
    const html = await desenharErro(Object.assign(new Error("falhou"), { digest: "1234567" }));
    expect(html).toContain("Código do erro: <!-- -->1234567");
  });

  it("sem código, como num erro do próprio navegador, não mostra a linha do código", async () => {
    expect(await desenharErro(new Error("falhou"))).not.toContain("Código do erro");
  });
});
