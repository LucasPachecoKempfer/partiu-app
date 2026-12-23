import type { Atividade, TurnoBloqueado } from "@/repositorio/tipos";
import type { UmaGravacaoPorVez } from "./uma-gravacao-por-vez";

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

/** As gravações que os Desfazer usam. Quem falha já mostra o próprio erro na tela. */
export type GravacoesDoDesfazer = {
  /** Devolve a atividade gravada, ou null quando falha. */
  voltarComoEstava: (anterior: Atividade) => Promise<Atividade | null>;
  /** Devolve se deu certo. */
  apagar: (ids: string[]) => Promise<boolean>;
  desbloquearTurno: (bloqueioId: string) => Promise<void>;
};

/**
 * O que cada Desfazer grava. A troca de chuva desfaz em ordem: primeiro sai o programa coberto e,
 * só se der certo, o ao ar livre volta ao turno. Assim uma falha nunca deixa os dois no mesmo
 * turno, e o sucesso de uma gravação não tira da tela o erro da outra.
 *
 * Devolve uma mensagem quando o erro de sempre ("Não deu para salvar agora. Tente de novo.")
 * enganaria, porque o Desfazer já saiu da tela: a volta à versão de antes que falhou, e a troca
 * que volta pela metade (o coberto saiu, mas o ao ar livre não voltou). O apagar e o desbloquear
 * já mostram um erro que diz como as coisas ficaram.
 */
export async function desfazerAviso(aviso: AvisoComDesfazer, gravacoes: GravacoesDoDesfazer): Promise<string | null> {
  switch (aviso.desfazer) {
    case "voltar_como_estava":
      if (await gravacoes.voltarComoEstava(aviso.anterior)) return null;
      return `Não deu para desfazer: ${aviso.anterior.titulo} continua onde está agora.`;
    case "apagar":
      await gravacoes.apagar(aviso.salvas.map((atividade) => atividade.id));
      return null;
    case "trocar":
      if (!(await gravacoes.apagar([aviso.nova.id]))) return null;
      if (await gravacoes.voltarComoEstava(aviso.anterior)) return null;
      return `${aviso.nova.titulo} saiu, mas não deu para voltar ${aviso.anterior.titulo} para o turno: ele continua no Se der tempo.`;
    case "desbloquear":
      await gravacoes.desbloquearTurno(aviso.bloqueio.id);
      return null;
  }
}

const ERRO_AO_DESFAZER = "Não deu para desfazer agora. Confira o cronograma.";

/** O que a tela mostra em volta do Desfazer. */
export type TelaDoDesfazer = {
  esconderAviso: () => void;
  /** null tira da tela o erro que estiver lá. */
  mostrarErro: (mensagem: string | null) => void;
};

/**
 * O toque no Desfazer do aviso. Com outra gravação ainda voltando, nada acontece e o aviso fica
 * (o botão aparece apagado enquanto isso). Senão o aviso sai, e o erro de um toque anterior
 * também: se este Desfazer der certo, ele continuaria no alto e a pessoa acharia que falhou.
 */
export async function tocarNoDesfazer(
  aviso: AvisoComDesfazer,
  trava: UmaGravacaoPorVez,
  tela: TelaDoDesfazer,
  gravacoes: GravacoesDoDesfazer,
): Promise<void> {
  if (trava.ocupada()) return;
  tela.esconderAviso();
  tela.mostrarErro(null);
  await trava.gravar(async () => {
    try {
      const erroProprio = await desfazerAviso(aviso, gravacoes);
      if (erroProprio) tela.mostrarErro(erroProprio);
    } catch (erro) {
      // As gravações mostram o próprio erro e não lançam; se uma passar a lançar, o aviso já saiu
      // da tela, e a falha não pode sumir calada.
      console.error("Não deu para desfazer", aviso.desfazer, erro);
      tela.mostrarErro(ERRO_AO_DESFAZER);
    }
  });
}
