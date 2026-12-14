import {
  apagarAtividades,
  ativarViagem,
  bloquearTurno,
  desbloquearTurno,
  desfazerApagar,
  lerAtividades,
  lerBloqueados,
  lerPlanoAtivo,
  lerViagemAtiva,
  lerViagemAtivaComBloqueados,
  lerViagens,
  marcarFicouParaTras,
  salvarAtividades,
  salvarViagem,
} from "@/servidor/acoes/plano";

/**
 * As ações de servidor do plano (src/servidor/acoes/plano.ts) num objeto só. O repositório remoto
 * recebe este objeto, e os testes passam outro no lugar, sem precisar de servidor.
 */
export const ACOES_DO_PLANO = {
  lerPlanoAtivo,
  lerViagemAtivaComBloqueados,
  lerViagemAtiva,
  lerViagens,
  lerAtividades,
  lerBloqueados,
  salvarViagem,
  ativarViagem,
  salvarAtividades,
  apagarAtividades,
  desfazerApagar,
  marcarFicouParaTras,
  bloquearTurno,
  desbloquearTurno,
};

export type AcoesDoPlano = typeof ACOES_DO_PLANO;
