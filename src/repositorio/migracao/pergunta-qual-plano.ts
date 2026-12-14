import type { EscolhaDoPlano } from "./levar-plano";
import { criarObservavel } from "./observavel";

/**
 * A pergunta "Qual plano quer ver agora?" entre a migração (que espera a resposta) e a caixa
 * que a mostra (src/componentes/PerguntaQualPlano.tsx). A caixa lê daqui com useSyncExternalStore.
 */

export type PerguntaAberta = EscolhaDoPlano & { responder: (viagemId: string) => void };

const pergunta = criarObservavel<PerguntaAberta | null>(null);

/** Abre a pergunta e espera a resposta: a id da viagem escolhida. */
export function perguntarQualPlano(escolha: EscolhaDoPlano): Promise<string> {
  return new Promise((resolver) => {
    pergunta.mudar({
      ...escolha,
      responder(viagemId) {
        pergunta.mudar(null);
        resolver(viagemId);
      },
    });
  });
}

export const perguntaAberta = pergunta.ler;
export const assinarPergunta = pergunta.assinar;
