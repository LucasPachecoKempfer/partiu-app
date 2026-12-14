/**
 * Um valor que a migração (fora do React) muda e que os componentes leem com useSyncExternalStore:
 * as perguntas "Levar o plano?" e "Qual plano quer ver agora?" e o aviso do plano que ficou no navegador.
 */
export type Observavel<Valor> = {
  ler: () => Valor;
  mudar: (novo: Valor) => void;
  assinar: (ouvinte: () => void) => () => void;
};

export function criarObservavel<Valor>(inicial: Valor): Observavel<Valor> {
  let atual = inicial;
  const ouvintes = new Set<() => void>();
  return {
    ler: () => atual,
    mudar(novo) {
      atual = novo;
      for (const ouvinte of ouvintes) ouvinte();
    },
    assinar(ouvinte) {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },
  };
}
