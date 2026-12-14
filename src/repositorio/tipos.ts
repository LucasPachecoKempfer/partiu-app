import type { AtividadeEntrada } from "@/esquemas/atividade";
import type { TurnoBloqueadoEntrada } from "@/esquemas/turno-bloqueado";
import type { ViagemEntrada } from "@/esquemas/viagem";

/** Viagem, atividade e turno bloqueado como as telas veem, nos dois modos. */
export type Viagem = ViagemEntrada & { ativa: boolean; criado_em: string; atualizado_em: string };
export type Atividade = AtividadeEntrada & {
  feita_em: string | null;
  criado_em: string;
  atualizado_em: string;
  apagado_em: string | null;
};
export type TurnoBloqueado = TurnoBloqueadoEntrada;

/** A viagem ativa com tudo o que as telas mostram dela. */
export type PlanoAtivo = { viagem: Viagem; atividades: Atividade[]; bloqueados: TurnoBloqueado[] };

/** A viagem ativa e os turnos ocupados, sem as atividades: o que a tela Férias mostra. */
export type ViagemComBloqueados = Omit<PlanoAtivo, "atividades">;

/**
 * A interface única que as telas usam. Duas implementações:
 * - local/  : IndexedDB, modo sem conta (etapa 1)
 * - remoto/ : chama as ações de servidor, modo com conta (etapa 2)
 * Trocar de modo não muda nenhuma tela.
 */
export interface Repositorio {
  viagemAtiva(): Promise<Viagem | null>;
  /**
   * A viagem ativa, as atividades (sem as apagadas) e os turnos bloqueados, numa leitura só.
   * Com conta, é uma chamada ao servidor em vez de três.
   */
  planoAtivo(): Promise<PlanoAtivo | null>;
  /** Como planoAtivo, sem as atividades: uma viagem longa tem milhares, e a tela Férias não usa. */
  viagemAtivaComBloqueados(): Promise<ViagemComBloqueados | null>;
  listarViagens(): Promise<Viagem[]>;
  /**
   * Cria ou atualiza, tudo ou nada. Uma viagem nova nasce ativa se nenhuma outra estiver ativa.
   * Se as datas mudarem, atividades de fora vão para "Se der tempo" e turnos ocupados de fora somem.
   *
   * `substituirTurnosBloqueados`: sem ele, os turnos ocupados ficam como estão. Com ele, passam
   * a ser exatamente essa lista (um por dia e turno); lista vazia libera todos. Um turno fora
   * das datas ou de outra viagem faz a gravação inteira falhar.
   */
  salvarViagem(
    viagem: ViagemEntrada,
    substituirTurnosBloqueados?: TurnoBloqueadoEntrada[],
  ): Promise<Viagem>;
  /** Ativa esta viagem e desativa as outras (uma ativa por vez). */
  ativarViagem(id: string): Promise<void>;

  /** Atividades da viagem, sem as apagadas. */
  listarAtividades(viagemId: string): Promise<Atividade[]>;
  /** Cria ou atualiza. Marca feita_em quando vira "feita" e limpa quando deixa de ser. */
  salvarAtividade(atividade: AtividadeEntrada): Promise<Atividade>;
  /** Como salvarAtividade, para várias de uma vez (as cópias de "Repetir todo dia"): tudo ou nada. */
  salvarAtividades(atividades: AtividadeEntrada[]): Promise<Atividade[]>;
  /**
   * Apagar marca apagado_em, para o Desfazer e a sincronização funcionarem. Recebe uma lista
   * para apagar uma série de "Repetir todo dia" de uma vez: tudo ou nada.
   */
  apagarAtividades(ids: string[]): Promise<void>;
  desfazerApagar(ids: string[]): Promise<void>;
  /**
   * "Ficou para trás" de uma vez: muda só o estado, e só das que ainda estão planejadas (com data e
   * sem apagar). Uma que outro aparelho já marcou como feita fica como está, e uma id que não existe
   * é ignorada. Devolve as que mudaram.
   */
  marcarComoFicouParaTras(ids: string[]): Promise<Atividade[]>;

  listarBloqueados(viagemId: string): Promise<TurnoBloqueado[]>;
  /** Bloquear um turno que já está bloqueado só troca o motivo. */
  bloquearTurno(bloqueio: TurnoBloqueadoEntrada): Promise<TurnoBloqueado>;
  desbloquearTurno(id: string): Promise<void>;
}
