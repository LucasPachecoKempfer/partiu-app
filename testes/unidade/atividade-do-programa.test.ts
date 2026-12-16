import { describe, expect, it } from "vitest";
import { DESTINOS, IDEIAS_GENERICAS } from "@/catalogo";
import { atividadeDoPrograma } from "@/catalogo/atividade-do-programa";
import { ROTULO_FAIXA_DE_PRECO } from "@/catalogo/esquema";
import { atividadeEntrada } from "@/esquemas/atividade";

const LUGAR = { data: "2026-12-20", turno: "tarde" as const, horario: null };
const IDENTIFICACAO = {
  id: "5d0f3c1e-8a7b-4c2d-9e6f-1a2b3c4d5e6f",
  viagemId: "7e1a2b3c-4d5e-4f60-8a9b-0c1d2e3f4a5b",
  ordem: 0,
  origem: "sugestao" as const,
};

describe("atividadeDoPrograma", () => {
  const programa = DESTINOS[0].programas[0];

  it("leva o programa, a origem e o id dele para o cronograma", () => {
    const atividade = atividadeDoPrograma(programa, LUGAR, IDENTIFICACAO);
    expect(atividade).toMatchObject({
      titulo: programa.titulo,
      data: LUGAR.data,
      turno: LUGAR.turno,
      local: programa.local,
      nota: programa.dica,
      preco: ROTULO_FAIXA_DE_PRECO[programa.preco],
      origem: "sugestao",
      sugestao_id: programa.id,
      estado: "planejada",
    });
  });

  it("passa no esquema de entrada, também para uma ideia genérica sem lugar", () => {
    expect(atividadeEntrada.safeParse(atividadeDoPrograma(programa, LUGAR, IDENTIFICACAO)).success).toBe(true);
    const daIdeia = atividadeDoPrograma(IDEIAS_GENERICAS[0], LUGAR, IDENTIFICACAO);
    expect(daIdeia.local).toBeNull();
    expect(atividadeEntrada.safeParse(daIdeia).success).toBe(true);
  });
});
