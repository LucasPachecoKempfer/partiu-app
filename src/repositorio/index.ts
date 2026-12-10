import { criarRepositorioLocal } from "./local/repositorio-local";
import type { Repositorio } from "./tipos";

let instancia: Repositorio | null = null;

/**
 * O repositório que as telas usam. Por enquanto só existe o local (navegador).
 * Quando houver conta, a escolha passa a depender do login, e esta instância
 * guardada precisa ser trocada ao entrar e ao sair.
 */
export function repositorio(): Repositorio {
  instancia ??= criarRepositorioLocal();
  return instancia;
}
