import type { PostgrestError } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { ErroNoBanco } from "@/servidor/plano/erro-no-banco";
import { LINHAS_POR_PAGINA, lerTodasAsLinhas } from "@/servidor/plano/todas-as-linhas";

/** Uma tabela de mentira com `total` linhas, que responde como o PostgREST a `.range(de, ate)`. */
function tabelaCom(total: number) {
  const linhas = Array.from({ length: total }, (_vazio, posicao) => ({ posicao }));
  const pedidos: [number, number][] = [];
  const pagina = (de: number, ate: number) => {
    pedidos.push([de, ate]);
    return Promise.resolve({ data: linhas.slice(de, ate + 1), error: null });
  };
  return { linhas, pagina, pedidos };
}

describe("ler todas as linhas", () => {
  it("lê uma página só quando cabe nela", async () => {
    const { pagina, pedidos } = tabelaCom(3);
    expect(await lerTodasAsLinhas(pagina)).toHaveLength(3);
    expect(pedidos).toEqual([[0, LINHAS_POR_PAGINA - 1]]);
  });

  it("segue para a próxima página até vir uma incompleta", async () => {
    const { linhas, pagina, pedidos } = tabelaCom(LINHAS_POR_PAGINA * 2 + 5);
    expect(await lerTodasAsLinhas(pagina)).toEqual(linhas);
    expect(pedidos).toHaveLength(3);
  });

  it("com a última página cheia, pede mais uma e para quando ela vem vazia", async () => {
    const { pagina, pedidos } = tabelaCom(LINHAS_POR_PAGINA);
    expect(await lerTodasAsLinhas(pagina)).toHaveLength(LINHAS_POR_PAGINA);
    expect(pedidos).toEqual([
      [0, LINHAS_POR_PAGINA - 1],
      [LINHAS_POR_PAGINA, LINHAS_POR_PAGINA * 2 - 1],
    ]);
  });

  it("uma falha no meio vira ErroNoBanco, em vez de devolver o plano pela metade", async () => {
    const { linhas } = tabelaCom(LINHAS_POR_PAGINA);
    const erro = { message: "falhou", code: "57014", details: "", hint: "" } as PostgrestError;
    const pagina = (de: number) =>
      Promise.resolve(de === 0 ? { data: linhas, error: null } : { data: null, error: erro });
    await expect(lerTodasAsLinhas(pagina)).rejects.toBeInstanceOf(ErroNoBanco);
  });
});
