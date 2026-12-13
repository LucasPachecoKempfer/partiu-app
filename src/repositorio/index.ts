import { criarRepositorioLocal } from "./local/repositorio-local";
import { prepararPlanoDaConta } from "./migracao/antes-de-ler";
import { ACOES_DO_PLANO } from "./remoto/acoes-do-plano";
import { criarRepositorioRemoto } from "./remoto/repositorio-remoto";
import type { Repositorio } from "./tipos";

/** Onde o plano fica: neste navegador (sem conta) ou na conta (Supabase). */
export type ModoDoPlano = "navegador" | "conta";

const instancias: Partial<Record<ModoDoPlano, Repositorio>> = {};

/**
 * O repositório de cada modo, criado uma vez só. Quem escolhe o modo é o ProvedorDoRepositorio,
 * a partir da sessão; as telas pegam o repositório com useRepositorio().
 */
export function repositorioDoModo(modo: ModoDoPlano): Repositorio {
  const repositorio = instancias[modo] ?? criarRepositorio(modo);
  instancias[modo] = repositorio;
  return repositorio;
}

function criarRepositorio(modo: ModoDoPlano): Repositorio {
  return modo === "conta" ? criarRepositorioRemoto(ACOES_DO_PLANO, prepararPlanoDaConta) : criarRepositorioLocal();
}
