/**
 * Qual sugestão fica no cartão grande do Início. As setas ‹ › andam pela lista em círculo, sem
 * dispensar nada: depois da última vem a primeira de novo.
 *
 * O destaque é lembrado pelo id, e não só pela posição, porque a lista muda sozinha: Adicionar ou
 * "Agora não" numa sugestão menor tira um item, e o cartão grande não deve trocar por causa disso.
 */
export type Destaque = { id: string | null; posicao: number };

export const DESTAQUE_INICIAL: Destaque = { id: null, posicao: 0 };

/** A posição, na lista de agora, da sugestão em destaque. */
export function posicaoDoDestaque(ids: readonly string[], destaque: Destaque): number {
  if (ids.length === 0) return 0;
  const posicaoDoId = destaque.id === null ? -1 : ids.indexOf(destaque.id);
  if (posicaoDoId >= 0) return posicaoDoId;
  // A que estava em destaque saiu da lista (Adicionar ou "Agora não"): a seguinte entra no lugar
  // dela, e depois da última volta a primeira, como nas setas.
  return destaque.posicao % ids.length;
}

/** O destaque depois de uma seta: -1 volta uma sugestão, 1 avança uma. */
export function destaqueAoLado(ids: readonly string[], posicao: number, passo: -1 | 1): Destaque {
  const nova = (posicao + passo + ids.length) % ids.length;
  return { id: ids[nova] ?? null, posicao: nova };
}

/** A lista começando pela sugestão em destaque; as que vinham antes dela vão para o fim. */
export function comecandoPor<Item>(lista: readonly Item[], posicao: number): Item[] {
  return [...lista.slice(posicao), ...lista.slice(0, posicao)];
}
