import { falhaCom, type Falha } from "./falha-mais-nova";

export type FalhaDasGravacoes = {
  /** Uma gravação vai começar. Devolve o que chamar quando ela der certo. */
  comecar: () => () => void;
  /** Mostra esta mensagem de erro, no lugar da que estiver na tela. */
  falhar: (mensagem: string) => void;
};

/**
 * O erro das gravações do plano. Uma gravação que dá certo tira da tela só o erro que já estava lá
 * quando ela começou: a pessoa tentou de novo, ou fez outra coisa depois de ler. Um erro que chegou
 * no meio dela (outra gravação, feita junto, que falhou) fica: sem ele, a atividade que falhou
 * voltaria como estava sem nada na tela explicando por quê. Acontece na tela Cronograma, que não tem
 * a trava de um toque por vez: marcar uma atividade e logo outra. `aoMudar` avisa a tela.
 */
export function criarFalhaDasGravacoes(aoMudar: (falha: Falha | null) => void): FalhaDasGravacoes {
  let naTela: Falha | null = null;

  function mostrar(falha: Falha | null) {
    naTela = falha;
    aoMudar(falha);
  }

  return {
    comecar() {
      const vistaAoComecar = naTela;
      return () => {
        if (naTela === vistaAoComecar) mostrar(null);
      };
    },
    falhar: (mensagem) => mostrar(falhaCom(mensagem)),
  };
}
