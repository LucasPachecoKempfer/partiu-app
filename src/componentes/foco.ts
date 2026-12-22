/**
 * O foco do teclado se perdeu: o elemento focado saiu da tela (um botão que virou texto, um
 * cartão que sumiu) e o navegador mandou o foco para o corpo da página, ou para a gaveta que o
 * contém. Quem usa teclado recomeçaria do topo, então quem chama leva o foco para perto de onde
 * ele estava. Se a pessoa já foi para outro lugar, o foco fica onde ela pôs.
 *
 * `elementoDePassagem` conta como perdido também um elemento que só guardou o foco à espera do
 * que vem depois (o fio da conversa, até a resposta chegar).
 */
export function focoSePerdeu(elementoDePassagem?: Element | null): boolean {
  const ativo = document.activeElement;
  if (!ativo || ativo === document.body || ativo.tagName === "DIALOG") return true;
  return ativo === elementoDePassagem;
}

let ondeFoiOUltimoToque: Element | null = null;

/**
 * Um toque pode mudar dois lugares no mesmo desenho: adicionar uma Sugestão também marca
 * "Adicionado" na linha do assistente que mostrava o mesmo programa. Só o lugar tocado devolve
 * o foco; sem isso, o primeiro a desenhar levaria o foco (e a rolagem) para longe da pessoa.
 * Quem devolve o foco marca o toque no próprio conteiner, com `onClickCapture`.
 */
export function marcarToque(conteiner: Element): void {
  ondeFoiOUltimoToque = conteiner;
}

export function foiOUltimoToque(conteiner: Element | null): boolean {
  return conteiner !== null && conteiner === ondeFoiOUltimoToque;
}
