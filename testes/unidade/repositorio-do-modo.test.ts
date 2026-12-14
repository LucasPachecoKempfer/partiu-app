import { describe, expect, it } from "vitest";
import { repositorioDoModo } from "@/repositorio";

describe("o repositório de cada modo", () => {
  it("é o mesmo enquanto a mesma pessoa está na conta", () => {
    expect(repositorioDoModo("conta", "id-da-bia")).toBe(repositorioDoModo("conta", "id-da-bia"));
    expect(repositorioDoModo("navegador")).toBe(repositorioDoModo("navegador"));
  });

  it("outra pessoa entrando na mesma aba ganha outro, sem o plano guardado da anterior", () => {
    const daBia = repositorioDoModo("conta", "id-da-bia");
    expect(repositorioDoModo("conta", "id-da-ana")).not.toBe(daBia);
  });
});
