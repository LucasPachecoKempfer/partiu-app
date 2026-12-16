import { describe, expect, it } from "vitest";
import { DESTINOS, IDEIAS_GENERICAS, destinoPeloSlug } from "@/catalogo";
import { carregarProgramas, SLUGS_CARREGAVEIS } from "@/catalogo/carregar-destino";
import { destino as esquemaDoDestino, ideiaGenerica as esquemaDaIdeia } from "@/catalogo/esquema";
import { TURNOS } from "@/dominio/tipos";

// O catálogo é escrito à mão: este teste é a revisão automática de cada arquivo novo.

/** Todos os ids do catálogo, para conferir que nenhum se repete. */
function todosOsIds(): string[] {
  const dosDestinos = DESTINOS.flatMap((destino) => [destino.id, ...destino.programas.map((programa) => programa.id)]);
  return [...dosDestinos, ...IDEIAS_GENERICAS.map((ideia) => ideia.id)];
}

function repetidos(valores: readonly string[]): string[] {
  return valores.filter((valor, posicao) => valores.indexOf(valor) !== posicao);
}

describe("catálogo de destinos", () => {
  it.each(DESTINOS.map((destino) => [destino.slug, destino] as const))("%s segue o esquema", (_slug, destino) => {
    const resultado = esquemaDoDestino.safeParse(destino);
    expect(resultado.error?.issues ?? []).toEqual([]);
  });

  it("não repete id em lugar nenhum", () => {
    expect(repetidos(todosOsIds())).toEqual([]);
  });

  it("não repete slug nem nome", () => {
    expect(repetidos(DESTINOS.map((destino) => destino.slug))).toEqual([]);
    expect(repetidos(DESTINOS.map((destino) => destino.nome))).toEqual([]);
  });

  it.each(DESTINOS.map((destino) => [destino.slug, destino] as const))(
    "%s não repete programa",
    (_slug, destino) => {
      expect(repetidos(destino.programas.map((programa) => programa.titulo))).toEqual([]);
    },
  );

  // O rascunho precisa de opções nos três turnos de cada destino.
  it.each(DESTINOS.map((destino) => [destino.slug, destino] as const))(
    "%s tem programa para cada turno",
    (_slug, destino) => {
      for (const turno of TURNOS) {
        const doTurno = destino.programas.filter((programa) => programa.turnos.includes(turno));
        expect(doTurno.length, `programas de ${turno}`).toBeGreaterThanOrEqual(2);
      }
    },
  );

  it("acha o destino pelo slug", () => {
    expect(destinoPeloSlug("rio-de-janeiro")?.nome).toBe("Rio de Janeiro");
    expect(destinoPeloSlug("atlantida")).toBeUndefined();
  });
});

describe("ideias genéricas", () => {
  it.each(IDEIAS_GENERICAS.map((ideia) => [ideia.titulo, ideia] as const))("%s segue o esquema", (_titulo, ideia) => {
    const resultado = esquemaDaIdeia.safeParse(ideia);
    expect(resultado.error?.issues ?? []).toEqual([]);
  });

  it("cobrem os três turnos", () => {
    for (const turno of TURNOS) {
      expect(IDEIAS_GENERICAS.some((ideia) => ideia.turnos.includes(turno)), turno).toBe(true);
    }
  });

  // Há destino sem nada coberto (Porto Seguro é quase só praia): no dia de chuva, quem socorre são estas ideias.
  it("têm opções cobertas para dia de chuva nos três turnos", () => {
    const cobertas = IDEIAS_GENERICAS.filter((ideia) => !ideia.ao_ar_livre);
    for (const turno of TURNOS) {
      expect(cobertas.some((ideia) => ideia.turnos.includes(turno)), turno).toBe(true);
    }
  });
});

describe("carregar os programas no navegador", () => {
  // Um destino novo entra em dois lugares: em DESTINOS e na lista de carregamento. Este teste
  // avisa quando um deles fica para trás.
  it("a lista de carregamento tem os mesmos destinos do catálogo", () => {
    expect([...SLUGS_CARREGAVEIS].sort()).toEqual(DESTINOS.map((destino) => destino.slug).sort());
  });

  it.each(DESTINOS.map((destino) => [destino.slug, destino] as const))("%s carrega os próprios programas", async (slug, destino) => {
    expect(await carregarProgramas(slug)).toEqual(destino.programas);
  });

  it.each(["nao-existe", "constructor", "__proto__"])("um slug desconhecido (%s) não traz programa", async (slug) => {
    expect(await carregarProgramas(slug)).toEqual([]);
  });
});
