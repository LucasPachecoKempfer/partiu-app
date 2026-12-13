import type { EscolhaDoPlano } from "./levar-plano";

/**
 * A pergunta "Qual plano quer ver agora?" entre a migração (que espera a resposta) e a caixa
 * que a mostra (src/componentes/PerguntaQualPlano.tsx). A caixa lê daqui com useSyncExternalStore.
 */

export type PerguntaAberta = EscolhaDoPlano & { responder: (viagemId: string) => void };

let aberta: PerguntaAberta | null = null;
const ouvintes = new Set<() => void>();

function avisarOuvintes() {
  for (const ouvinte of ouvintes) ouvinte();
}

/** Abre a pergunta e espera a resposta: a id da viagem escolhida. */
export function perguntarQualPlano(escolha: EscolhaDoPlano): Promise<string> {
  return new Promise((resolver) => {
    aberta = {
      ...escolha,
      responder(viagemId) {
        aberta = null;
        avisarOuvintes();
        resolver(viagemId);
      },
    };
    avisarOuvintes();
  });
}

export function perguntaAberta(): PerguntaAberta | null {
  return aberta;
}

export function assinarPergunta(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
}
