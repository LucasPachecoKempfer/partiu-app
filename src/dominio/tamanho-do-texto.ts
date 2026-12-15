/**
 * Tamanho do texto do site inteiro (botão Aa): 100, 115 ou 130% das medidas do protótipo.
 * O valor vira o atributo `data-texto` do <html> (src/estilos/tokens.css). Sem conta fica neste
 * navegador; com conta fica também em perfil.tamanho_texto, para seguir a pessoa em outro computador.
 */
export const TAMANHOS_DO_TEXTO = [
  { valor: "100", rotulo: "Padrão" },
  { valor: "115", rotulo: "Grande, 115%" },
  { valor: "130", rotulo: "Maior, 130%" },
] as const;

export type TamanhoDoTexto = (typeof TAMANHOS_DO_TEXTO)[number]["valor"];

export const VALORES_DO_TAMANHO = TAMANHOS_DO_TEXTO.map((tamanho) => tamanho.valor) as [
  TamanhoDoTexto,
  ...TamanhoDoTexto[],
];

export const TAMANHO_PADRAO: TamanhoDoTexto = "100";

/** O tamanho guardado (no navegador ou no banco, onde é número), ou o padrão se for qualquer outra coisa. */
export function tamanhoDoTexto(guardado: unknown): TamanhoDoTexto {
  const texto = String(guardado);
  return VALORES_DO_TAMANHO.find((valor) => valor === texto) ?? TAMANHO_PADRAO;
}

/** O atributo `data-texto` do <html>: nenhum no tamanho padrão. */
export function atributoDoTamanho(tamanho: TamanhoDoTexto): TamanhoDoTexto | undefined {
  return tamanho === TAMANHO_PADRAO ? undefined : tamanho;
}
