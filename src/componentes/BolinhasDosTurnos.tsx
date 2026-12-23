/** Uma bolinha por turno, na ordem do dia: cada uma acende 200 ms depois da anterior. */
const ATRASO_DE_CADA_TURNO = ["[animation-delay:0ms]", "[animation-delay:200ms]", "[animation-delay:400ms]"];

const TAMANHOS = {
  grande: { fileira: "gap-3", bolinha: "size-4" },
  pequeno: { fileira: "gap-1", bolinha: "size-1.5" },
};

/**
 * As três bolinhas (Manhã, Tarde, Noite) que acendem em sequência enquanto algo não volta: grandes
 * no "Abrindo o seu plano…", pequenas no "Salvando…". Quem prefere menos movimento vê as bolinhas
 * paradas. Só enfeitam: o texto ao lado diz o que está acontecendo.
 */
export function BolinhasDosTurnos({ tamanho }: { tamanho: keyof typeof TAMANHOS }) {
  const { fileira, bolinha } = TAMANHOS[tamanho];
  return (
    <span aria-hidden="true" className={`flex ${fileira}`}>
      {ATRASO_DE_CADA_TURNO.map((atraso) => (
        <span
          key={atraso}
          className={`${bolinha} rounded-full bg-mar animate-turno-acendendo motion-reduce:animate-none ${atraso}`}
        />
      ))}
    </span>
  );
}
