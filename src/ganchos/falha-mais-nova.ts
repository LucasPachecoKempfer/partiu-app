/**
 * Uma falha que a tela mostra. É um objeto, e não só o texto, para a mesma falha de novo ("Não deu
 * para salvar agora", duas vezes) contar como outra: a comparação é pelo objeto, não pela mensagem.
 */
export type Falha = { readonly mensagem: string };

/** Uma falha nova com esta mensagem, ou nenhuma. */
export function falhaCom(mensagem: string | null): Falha | null {
  return mensagem === null ? null : { mensagem };
}

/**
 * O Início e a tela do Assistente guardam duas falhas, uma em cada gancho: a de
 * useGravacoesComDesfazer (um Adicionar do catálogo, uma opção do assistente que venceu, a
 * mensagem própria de um Desfazer) e a do useCronograma (qualquer outra gravação do plano). Uma
 * mesma ação pode escrever nas duas. Só uma aparece no alto da tela, e tem de ser a mais nova: dar
 * sempre preferência a uma delas escondia uma falha recente atrás de uma antiga, que a pessoa já
 * tinha visto. O useErroMaisNovo guarda isto entre um desenho e outro.
 */
export type FalhasVistas = {
  /** As falhas como estavam no último desenho, para saber qual mudou. */
  anteriores: readonly (Falha | null)[];
  /** A posição da falha que apareceu por último, ou null antes da primeira. */
  maisNova: number | null;
};

export const NENHUMA_FALHA_VISTA: FalhasVistas = { anteriores: [], maisNova: null };

/**
 * Anota qual falha acabou de aparecer: a que mudou desde o último desenho e não é nenhuma. Duas
 * novas no mesmo desenho: vale a primeira da lista. As telas passam primeiro a das gravações do
 * assistente, porque, quando um Desfazer falha, ela chega junto com o "Não deu para salvar" do
 * cronograma e diz como as coisas ficaram ("X continua onde está agora").
 *
 * Se nada mudou, devolve o mesmo objeto: o useErroMaisNovo só guarda o estado quando ele muda, e
 * um objeto novo a cada desenho deixaria o desenho num laço.
 */
export function anotarFalhas(vistas: FalhasVistas, falhas: readonly (Falha | null)[]): FalhasVistas {
  const mudou =
    falhas.length !== vistas.anteriores.length ||
    falhas.some((falha, posicao) => falha !== vistas.anteriores[posicao]);
  if (!mudou) return vistas;
  const apareceu = falhas.findIndex((falha, posicao) => falha !== null && falha !== vistas.anteriores[posicao]);
  return { anteriores: [...falhas], maisNova: apareceu >= 0 ? apareceu : vistas.maisNova };
}

/** A mensagem da falha mais nova que ainda está guardada; se ela já saiu, a primeira que sobrou. */
export function mensagemParaMostrar(vistas: FalhasVistas, falhas: readonly (Falha | null)[]): string | null {
  const maisNova = vistas.maisNova === null ? null : falhas[vistas.maisNova];
  return (maisNova ?? falhas.find((falha) => falha !== null))?.mensagem ?? null;
}
