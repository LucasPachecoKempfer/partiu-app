import type { ReactNode } from "react";

/**
 * As duas colunas do Início e do Cronograma: o conteúdo e a coluna lateral.
 * A partir de 1280 px, as colunas do protótipo (920 e 380 px em 1440) crescem juntas, na
 * mesma proporção, quando a página fica mais larga; a lateral nunca fica abaixo de 380 px.
 * De 1024 a 1279 px, a lateral fica com 320 px. Abaixo disso, uma coluna só, com a lateral
 * embaixo do conteúdo.
 */
export function GradeComLateral({ children }: { children: ReactNode }) {
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-8 xl:grid-cols-[minmax(0,920fr)_minmax(380px,380fr)] xl:gap-11">
      {children}
    </div>
  );
}
