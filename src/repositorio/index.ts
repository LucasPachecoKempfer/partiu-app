import { comGravacoesContadas } from "./gravacoes-em-andamento";
import { criarRepositorioLocal } from "./local/repositorio-local";
import { prepararPlanoDaConta } from "./migracao/antes-de-ler";
import { ACOES_DO_PLANO } from "./remoto/acoes-do-plano";
import { comPlanoGuardado } from "./remoto/plano-guardado";
import { criarRepositorioRemoto } from "./remoto/repositorio-remoto";
import type { Repositorio } from "./tipos";

/** Onde o plano fica: neste navegador (sem conta) ou na conta (Supabase). */
export type ModoDoPlano = "navegador" | "conta";

let doNavegador: Repositorio | undefined;
let daConta: { contaId: string; repositorio: Repositorio } | undefined;

/**
 * O repositório de cada modo, criado uma vez só. Quem escolhe o modo é o ProvedorDoRepositorio,
 * a partir da sessão; as telas pegam o repositório com useRepositorio().
 * O da conta guarda o último plano lido (remoto/plano-guardado.ts), então é um por conta: quem
 * sai e deixa outra pessoa entrar na mesma aba não deixa o plano dela à mostra.
 * Os dois contam as gravações em andamento, para o aviso "Salvando…" (./gravacoes-em-andamento.ts).
 */
export function repositorioDoModo(modo: ModoDoPlano, contaId = ""): Repositorio {
  if (modo === "navegador") {
    doNavegador ??= comGravacoesContadas(criarRepositorioLocal());
    return doNavegador;
  }
  if (daConta?.contaId !== contaId) {
    const remoto = comPlanoGuardado(criarRepositorioRemoto(ACOES_DO_PLANO, prepararPlanoDaConta));
    daConta = { contaId, repositorio: comGravacoesContadas(remoto) };
  }
  return daConta.repositorio;
}
