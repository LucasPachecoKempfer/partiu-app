import type { Viagem } from "../tipos";
import { criarObservavel } from "./observavel";

/**
 * A pergunta "Levar o plano deste navegador para a sua conta?" entre a migração (que espera a
 * resposta) e a caixa que a mostra (src/componentes/PerguntaSeLevaPlano.tsx).
 *
 * Por que perguntar: entrar por um link de e-mail abre a sessão da conta dona do link. Se alguém
 * manda o próprio link de confirmação ("confirme aqui"), quem clica entra na conta dessa pessoa,
 * e o plano deste navegador iria junto sem ninguém ver. A caixa mostra o e-mail da conta antes.
 */

export type PerguntaSeLevaAberta = { viagens: Viagem[]; responder: (levar: boolean) => void };

const pergunta = criarObservavel<PerguntaSeLevaAberta | null>(null);

/** Abre a pergunta com as viagens deste navegador e espera a resposta: levar ou não. */
export function perguntarSeLeva(viagens: Viagem[]): Promise<boolean> {
  return new Promise((resolver) => {
    pergunta.mudar({
      viagens,
      responder(levar) {
        pergunta.mudar(null);
        resolver(levar);
      },
    });
  });
}

export const perguntaSeLevaAberta = pergunta.ler;
export const assinarPerguntaSeLeva = pergunta.assinar;
