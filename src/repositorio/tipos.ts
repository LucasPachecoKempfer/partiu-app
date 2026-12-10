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

/**
 * A interface única que as telas usam. Duas implementações:
 * - local/  : IndexedDB, modo sem conta (etapa 1)
 * - remoto/ : chama as ações de servidor, modo com conta (etapa 2)
 * Trocar de modo não muda nenhuma tela.
 */
export interface Repositorio {
  viagemAtiva(): Promise<Viagem | null>;
  listarViagens(): Promise<Viagem[]>;
  /**
   * Cria ou atualiza. A primeira viagem já nasce ativa.
   * Se as datas mudarem, o que ficar fora delas vai para "Se der tempo".
   */
  salvarViagem(viagem: ViagemEntrada): Promise<Viagem>;
  /** Ativa esta viagem e desativa as outras (uma ativa por vez). */
  ativarViagem(id: string): Promise<void>;

  /** Atividades da viagem, sem as apagadas. */
  listarAtividades(viagemId: string): Promise<Atividade[]>;
  /** Cria ou atualiza. Marca feita_em quando vira "feita" e limpa quando deixa de ser. */
  salvarAtividade(atividade: AtividadeEntrada): Promise<Atividade>;
  /** Apagar marca apagado_em, para o Desfazer e a sincronização funcionarem. */
  apagarAtividade(id: string): Promise<void>;
  desfazerApagar(id: string): Promise<void>;

  listarBloqueados(viagemId: string): Promise<TurnoBloqueado[]>;
  /** Bloquear um turno que já está bloqueado só troca o motivo. */
  bloquearTurno(bloqueio: TurnoBloqueadoEntrada): Promise<TurnoBloqueado>;
  desbloquearTurno(id: string): Promise<void>;
}
