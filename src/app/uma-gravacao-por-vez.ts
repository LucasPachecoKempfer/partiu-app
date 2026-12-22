export type UmaGravacaoPorVez = {
  ocupada: () => boolean;
  gravar: (gravacao: () => Promise<void>) => Promise<void>;
};

/**
 * Segura os toques enquanto uma gravação não volta. Cada toque confere o plano do último desenho:
 * dois Adicionar seguidos poriam o mesmo programa duas vezes, ou dois programas num turno que só
 * tinha lugar para um. A trava vale na hora, sem esperar o próximo desenho, e `aoMudar` avisa a
 * tela, para os botões ficarem apagados enquanto isso.
 */
export function criarUmaGravacaoPorVez(aoMudar: (gravando: boolean) => void): UmaGravacaoPorVez {
  let gravandoAgora = false;
  return {
    /** Uma gravação ainda não voltou. */
    ocupada: () => gravandoAgora,
    /** Grava, a não ser que outra gravação ainda não tenha voltado: aí o toque não faz nada. */
    async gravar(gravacao: () => Promise<void>): Promise<void> {
      if (gravandoAgora) return;
      gravandoAgora = true;
      aoMudar(true);
      try {
        await gravacao();
      } finally {
        gravandoAgora = false;
        aoMudar(false);
      }
    },
  };
}
