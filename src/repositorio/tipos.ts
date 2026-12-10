import type { AtividadeEntrada } from "@/esquemas/atividade";
import type { ViagemEntrada } from "@/esquemas/viagem";

/** Viagem e atividade como as telas veem, nos dois modos. */
export type Viagem = ViagemEntrada & { ativa: boolean; criado_em: string; atualizado_em: string };
export type Atividade = AtividadeEntrada & {
  feita_em: string | null;
  criado_em: string;
  atualizado_em: string;
  apagado_em: string | null;
};

/**
 * A interface única que as telas usam. Duas implementações:
 * - local/  : IndexedDB, modo sem conta (etapa 1)
 * - remoto/ : chama as ações de servidor, modo com conta (etapa 2)
 * Trocar de modo não muda nenhuma tela.
 */
export interface Repositorio {
  viagemAtiva(): Promise<Viagem | null>;
  listarViagens(): Promise<Viagem[]>;
  salvarViagem(viagem: ViagemEntrada): Promise<Viagem>;
  ativarViagem(id: string): Promise<void>;

  listarAtividades(viagemId: string): Promise<Atividade[]>;
  salvarAtividade(atividade: AtividadeEntrada): Promise<Atividade>;
  /** Apagar marca apagado_em, para o Desfazer e a sincronização funcionarem. */
  apagarAtividade(id: string): Promise<void>;
  desfazerApagar(id: string): Promise<void>;
}
