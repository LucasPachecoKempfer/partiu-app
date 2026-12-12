import { describe, expect, it } from "vitest";
import { ErroAoAbrir, motivoDoErro } from "@/repositorio/erros";
import { criarRepositorioLocal } from "@/repositorio/local/repositorio-local";

/** Um erro como o IndexedDB rejeita: um DOMException com o nome do problema. */
function erroDoNavegador(nome: string) {
  return new DOMException("mensagem do navegador", nome);
}

/** Um IndexedDB que recebe o pedido e nunca responde, como quando outra aba segura o banco. */
const bancoQueNuncaResponde = { open: () => ({}) } as unknown as IDBFactory;

/** Um IndexedDB que recusa na hora, como alguns navegadores com o armazenamento bloqueado. */
const bancoQueRecusa = {
  open: () => {
    throw erroDoNavegador("SecurityError");
  },
} as unknown as IDBFactory;

describe("o motivo de o plano não abrir", () => {
  it("armazenamento bloqueado (janela anônima, site sem permissão)", () => {
    expect(motivoDoErro(erroDoNavegador("SecurityError"))).toBe("armazenamento_bloqueado");
    expect(motivoDoErro(erroDoNavegador("InvalidStateError"))).toBe("armazenamento_bloqueado");
  });

  it("plano salvo por uma versão mais nova do Partiu", () => {
    expect(motivoDoErro(erroDoNavegador("VersionError"))).toBe("versao_mais_nova");
  });

  it("o erro que já sabe o motivo diz qual é", () => {
    expect(motivoDoErro(new ErroAoAbrir("outra_aba", "demorou"))).toBe("outra_aba");
  });

  it("qualquer outra coisa é desconhecido", () => {
    expect(motivoDoErro(new Error("falhou"))).toBe("desconhecido");
    expect(motivoDoErro(erroDoNavegador("UnknownError"))).toBe("desconhecido");
    expect(motivoDoErro("texto solto")).toBe("desconhecido");
    expect(motivoDoErro(null)).toBe("desconhecido");
  });
});

describe("abrir o plano no navegador", () => {
  it("desiste quando o banco não responde a tempo, com o motivo outra_aba", async () => {
    const repositorio = criarRepositorioLocal({ fabrica: bancoQueNuncaResponde, tempoLimite: 20 });
    const falha = await repositorio.viagemAtiva().catch((erro: unknown) => erro);
    expect(motivoDoErro(falha)).toBe("outra_aba");
  });

  it("depois de desistir, a próxima chamada tenta abrir de novo", async () => {
    let tentativas = 0;
    const fabrica = {
      open: () => {
        tentativas += 1;
        return {};
      },
    } as unknown as IDBFactory;
    const repositorio = criarRepositorioLocal({ fabrica, tempoLimite: 20 });
    await repositorio.viagemAtiva().catch(() => {});
    await repositorio.viagemAtiva().catch(() => {});
    expect(tentativas).toBe(2);
  });

  it("navegador que recusa na hora vira armazenamento bloqueado, sem esperar o tempo limite", async () => {
    const repositorio = criarRepositorioLocal({ fabrica: bancoQueRecusa, tempoLimite: 60_000 });
    const falha = await repositorio.viagemAtiva().catch((erro: unknown) => erro);
    expect(motivoDoErro(falha)).toBe("armazenamento_bloqueado");
  });
});
