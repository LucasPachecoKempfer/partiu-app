import { describe, expect, it } from "vitest";
import {
  comecandoPor,
  DESTAQUE_INICIAL,
  destaqueAoLado,
  posicaoDoDestaque,
} from "@/app/sugestao-em-destaque";

const IDS = ["praia", "museu", "trilha", "feira"];

describe("posicaoDoDestaque", () => {
  it("começa pela primeira sugestão", () => {
    expect(posicaoDoDestaque(IDS, DESTAQUE_INICIAL)).toBe(0);
  });

  it("segue a mesma sugestão quando uma de antes sai da lista", () => {
    const semAPraia = ["museu", "trilha", "feira"];
    expect(posicaoDoDestaque(semAPraia, { id: "trilha", posicao: 2 })).toBe(1);
  });

  it("põe a seguinte no lugar da que saiu", () => {
    const semATrilha = ["praia", "museu", "feira"];
    expect(posicaoDoDestaque(semATrilha, { id: "trilha", posicao: 2 })).toBe(2);
  });

  it("volta para a primeira quando a última sai", () => {
    expect(posicaoDoDestaque(["praia", "museu", "trilha"], { id: "feira", posicao: 3 })).toBe(0);
  });

  it("sem sugestões, fica no começo", () => {
    expect(posicaoDoDestaque([], { id: "praia", posicao: 2 })).toBe(0);
  });
});

describe("destaqueAoLado", () => {
  it("avança e volta uma sugestão", () => {
    expect(destaqueAoLado(IDS, 1, 1)).toEqual({ id: "trilha", posicao: 2 });
    expect(destaqueAoLado(IDS, 1, -1)).toEqual({ id: "praia", posicao: 0 });
  });

  it("anda em círculo nas pontas", () => {
    expect(destaqueAoLado(IDS, 3, 1)).toEqual({ id: "praia", posicao: 0 });
    expect(destaqueAoLado(IDS, 0, -1)).toEqual({ id: "feira", posicao: 3 });
  });
});

describe("comecandoPor", () => {
  it("leva para o fim as que vinham antes do destaque", () => {
    expect(comecandoPor(IDS, 2)).toEqual(["trilha", "feira", "praia", "museu"]);
  });

  it("na posição zero, deixa a lista como está", () => {
    expect(comecandoPor(IDS, 0)).toEqual(IDS);
  });
});
