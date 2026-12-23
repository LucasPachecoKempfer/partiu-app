import { describe, expect, it } from "vitest";
import {
  ehPaginaDoPlanejador,
  ENTRAR_COM_SESSAO_ACABADA,
  entrarComAviso,
  paraOndeAntesDoPlanejador,
  trouxeCookieDeSessao,
} from "@/servidor/escolha-de-entrada";

describe("Entrar com um aviso", () => {
  it("leva o aviso no endereço, que a página Entrar confere", () => {
    expect(ENTRAR_COM_SESSAO_ACABADA).toBe("/entrar?aviso=sessao-acabou");
    expect(entrarComAviso("rascunho-nao-entrou")).toBe("/entrar?aviso=rascunho-nao-entrou");
  });
});

describe("as páginas do planejador", () => {
  it("são o Início, o Cronograma, Destinos, Configurar férias e o Assistente", () => {
    for (const caminho of ["/", "/cronograma", "/destinos", "/ferias", "/assistente"]) {
      expect(ehPaginaDoPlanejador(caminho)).toBe(true);
    }
  });

  it("não incluem as telas de conta, o guia visual nem endereços parecidos", () => {
    for (const caminho of ["/entrar", "/criar-conta", "/confirmar", "/guia-visual", "/cronogramas", "/ferias-velhas", "/assistentes"]) {
      expect(ehPaginaDoPlanejador(caminho)).toBe(false);
    }
  });
});

describe("a primeira tela", () => {
  const primeiraVisita = { caminho: "/", temSessao: false, sessaoAcabou: false, escolheuSemConta: false };

  it("é Entrar para quem nunca entrou nem escolheu seguir sem conta", () => {
    expect(paraOndeAntesDoPlanejador(primeiraVisita)).toBe("/entrar");
    expect(paraOndeAntesDoPlanejador({ ...primeiraVisita, caminho: "/cronograma" })).toBe("/entrar");
  });

  it("é o planejador para quem já entrou na conta", () => {
    expect(paraOndeAntesDoPlanejador({ ...primeiraVisita, temSessao: true })).toBeNull();
  });

  it("é o planejador para quem escolheu Usar sem conta", () => {
    expect(paraOndeAntesDoPlanejador({ ...primeiraVisita, escolheuSemConta: true })).toBeNull();
  });

  it("é Entrar com o aviso para quem teve a sessão encerrada, mesmo que um dia tenha usado sem conta", () => {
    const sessaoAcabou = { ...primeiraVisita, sessaoAcabou: true };
    expect(paraOndeAntesDoPlanejador(sessaoAcabou)).toBe(ENTRAR_COM_SESSAO_ACABADA);
    expect(paraOndeAntesDoPlanejador({ ...sessaoAcabou, escolheuSemConta: true })).toBe(ENTRAR_COM_SESSAO_ACABADA);
  });

  it("não desvia quem abre as próprias telas de conta", () => {
    expect(paraOndeAntesDoPlanejador({ ...primeiraVisita, caminho: "/entrar" })).toBeNull();
    expect(paraOndeAntesDoPlanejador({ ...primeiraVisita, caminho: "/confirmar", sessaoAcabou: true })).toBeNull();
  });
});

describe("os cookies da sessão do Supabase", () => {
  it("são os do token, inteiros ou em pedaços", () => {
    expect(trouxeCookieDeSessao(["sb-127-auth-token"])).toBe(true);
    expect(trouxeCookieDeSessao(["partiu-sem-conta", "sb-abc-auth-token.0", "sb-abc-auth-token.1"])).toBe(true);
  });

  it("não incluem o verificador do Google nem outros cookies", () => {
    expect(trouxeCookieDeSessao(["sb-127-auth-token-code-verifier"])).toBe(false);
    expect(trouxeCookieDeSessao(["partiu-sem-conta", "outro"])).toBe(false);
    expect(trouxeCookieDeSessao([])).toBe(false);
  });
});
