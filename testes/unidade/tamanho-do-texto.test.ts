import { describe, expect, it } from "vitest";
import { atributoDoTamanho, tamanhoDoTexto } from "@/dominio/tamanho-do-texto";

describe("o tamanho do texto guardado", () => {
  it("aceita o texto do navegador e o número do banco", () => {
    expect(tamanhoDoTexto("115")).toBe("115");
    expect(tamanhoDoTexto(130)).toBe("130");
    expect(tamanhoDoTexto(100)).toBe("100");
  });

  it("qualquer outra coisa vira o tamanho padrão", () => {
    for (const guardado of [null, undefined, "", "150", "grande", 115.5, {}]) {
      expect(tamanhoDoTexto(guardado)).toBe("100");
    }
  });

  it("no tamanho padrão, o <html> fica sem o atributo", () => {
    expect(atributoDoTamanho("100")).toBeUndefined();
    expect(atributoDoTamanho("130")).toBe("130");
  });
});
