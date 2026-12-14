import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import { ErroNoBanco } from "./erro-no-banco";

/**
 * O PostgREST devolve no máximo 1.000 linhas por consulta (max_rows em supabase/config.jsonc, o
 * mesmo do Supabase hospedado) e corta o resto sem avisar. Uma viagem longa passa disso: 366 dias
 * com os três turnos cheios são milhares de atividades.
 */
export const LINHAS_POR_PAGINA = 1000;

type Pagina = PromiseLike<{ data: unknown; error: PostgrestError | null }>;

/**
 * Lê de 1.000 em 1.000 até vir uma página incompleta. `pagina(de, ate)` é a consulta com
 * `.range(de, ate)`, e ela precisa de uma ordem sem empate (termine com a id, ou com colunas que
 * juntas são únicas): senão, uma linha pode aparecer em duas páginas ou em nenhuma.
 */
export async function lerTodasAsLinhas<Linha>(pagina: (de: number, ate: number) => Pagina): Promise<Linha[]> {
  const todas: Linha[] = [];
  for (let de = 0; ; de += LINHAS_POR_PAGINA) {
    const { data, error } = await pagina(de, de + LINHAS_POR_PAGINA - 1);
    if (error) throw new ErroNoBanco(error);
    const linhas = data as Linha[];
    todas.push(...linhas);
    if (linhas.length < LINHAS_POR_PAGINA) return todas;
  }
}
