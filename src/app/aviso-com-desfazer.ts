import type { Atividade, TurnoBloqueado } from "@/repositorio/tipos";

/**
 * O aviso com Desfazer do Início e do Assistente (prancha 11), e o que cada Desfazer faz:
 * - voltar_como_estava: uma sugestão aceita ou um programa movido volta à versão de antes;
 * - apagar: o que entrou (uma ideia da gaveta, um programa do catálogo) sai do plano;
 * - trocar: a troca de chuva volta, com o programa ao ar livre no lugar e o coberto fora;
 * - desbloquear: o turno deixado livre volta a aceitar sugestões.
 */
export type AvisoComDesfazer = { mensagem: string } & (
  | { desfazer: "voltar_como_estava"; anterior: Atividade }
  | { desfazer: "apagar"; salvas: Atividade[] }
  | { desfazer: "trocar"; anterior: Atividade; nova: Atividade }
  | { desfazer: "desbloquear"; bloqueio: TurnoBloqueado }
);

/** Com uma chave por item e tipo de aviso, um aviso novo no lugar de outro recomeça a contagem. */
export function chaveDoAviso(aviso: AvisoComDesfazer): string {
  switch (aviso.desfazer) {
    case "voltar_como_estava":
      return `${aviso.desfazer} ${aviso.anterior.id}`;
    case "apagar":
      return `${aviso.desfazer} ${aviso.salvas[0].id}`;
    case "trocar":
      return `${aviso.desfazer} ${aviso.nova.id}`;
    case "desbloquear":
      return `${aviso.desfazer} ${aviso.bloqueio.id}`;
  }
}
