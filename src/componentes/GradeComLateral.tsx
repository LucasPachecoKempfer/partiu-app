import type { ReactNode } from "react";

/**
 * As colunas de cada tela, das pranchas: no Cronograma (05), 920 e 380 px em 1440; no Início
 * (03), 872 e 440 px, com um vão menor. A partir de 1280 px, as duas crescem juntas, na mesma
 * proporção, quando a página fica mais larga, e a lateral nunca fica abaixo da medida dela.
 * De 1024 a 1279 px, a lateral tem largura fixa. Abaixo disso, uma coluna só, com a lateral
 * embaixo do conteúdo.
 */
const COLUNAS = {
  cronograma:
    "lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-8 xl:grid-cols-[minmax(0,920fr)_minmax(380px,380fr)] xl:gap-11",
  inicio: "lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8 xl:grid-cols-[minmax(0,872fr)_minmax(440px,440fr)]",
};

export function GradeComLateral({
  colunas,
  ocupaAAltura = false,
  children,
}: {
  colunas: keyof typeof COLUNAS;
  /** No desktop, estica até o fim da janela (o pai precisa ser flex em coluna). */
  ocupaAAltura?: boolean;
  children: ReactNode;
}) {
  // minmax(0, 1fr) na coluna única: sem ele, a coluna cresce até caber a linha mais comprida que
  // não quebra, e a página rola para os lados no celular.
  return (
    <div className={`grid grid-cols-[minmax(0,1fr)] gap-10 ${COLUNAS[colunas]} ${ocupaAAltura ? "lg:flex-1" : ""}`}>{children}</div>
  );
}
