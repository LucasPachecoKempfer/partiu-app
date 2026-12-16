import { describe, expect, it } from "vitest";
import { lerPerguntasDispensadas } from "@/ganchos/usePerguntasDispensadas";
import { lerDispensados } from "@/ganchos/useProgramasDispensados";

// O "Agora não" dos programas fica no localStorage, que qualquer extensão ou versão velha do app
// pode ter mexido: o que não for uma lista de ids vira lista vazia, sem quebrar o Início.
describe("lerDispensados", () => {
  const ID = "0b1c6a52-2f4e-4c2e-9a39-3e7f1d2b8c11";

  it("lê a lista guardada", () => {
    expect(lerDispensados(JSON.stringify([ID]))).toEqual([ID]);
  });

  it.each([
    ["nada guardado", null],
    ["texto que não é JSON", "{quebrado"],
    ["JSON que não é lista", JSON.stringify({ id: ID })],
    ["lista com coisa que não é id", JSON.stringify([ID, 42])],
  ])("%s vira lista vazia", (_caso, texto) => {
    expect(lerDispensados(texto)).toEqual([]);
  });
});

describe("lerPerguntasDispensadas", () => {
  it("lê os ids das perguntas e descarta o que não tem a cara de um", () => {
    expect(lerPerguntasDispensadas(JSON.stringify(["dia_vazio:2026-12-26"]))).toEqual(["dia_vazio:2026-12-26"]);
    expect(lerPerguntasDispensadas(JSON.stringify(["<script>"]))).toEqual([]);
    expect(lerPerguntasDispensadas("{quebrado")).toEqual([]);
  });
});
