import { describe, expect, it } from "vitest";
import { destinosDaBusca, textoDeBusca, type DestinoNaBusca } from "@/catalogo/busca";

const DESTINOS: DestinoNaBusca[] = [
  { slug: "rio-de-janeiro", nome: "Rio de Janeiro", tipo: "praia" },
  { slug: "joao-pessoa", nome: "João Pessoa", tipo: "praia" },
  { slug: "gramado", nome: "Gramado e Canela", tipo: "serra" },
  { slug: "salvador", nome: "Salvador", tipo: "cidade_historica" },
];

function slugsDa(busca: string): string[] {
  return destinosDaBusca(DESTINOS, busca).map((destino) => destino.slug);
}

describe("busca de destinos", () => {
  it("ignora acento, maiúscula e espaço nas pontas", () => {
    expect(textoDeBusca("  JOÃO Pessoa ")).toBe("joao pessoa");
  });

  it("acha pelo pedaço do nome, com ou sem acento", () => {
    expect(slugsDa("joao")).toEqual(["joao-pessoa"]);
    expect(slugsDa("Canela")).toEqual(["gramado"]);
  });

  it("acha pelo tipo, como o campo sugere", () => {
    expect(slugsDa("serra")).toEqual(["gramado"]);
    expect(slugsDa("historica")).toEqual(["salvador"]);
    expect(slugsDa("praia")).toEqual(["rio-de-janeiro", "joao-pessoa"]);
  });

  it("busca vazia ou só com espaços acha todos", () => {
    expect(slugsDa("   ")).toHaveLength(DESTINOS.length);
  });

  it("não acha o que não está no catálogo", () => {
    expect(slugsDa("Ubatuba")).toEqual([]);
  });
});
