import { Botao, BotaoLink } from "@/componentes/Botao";
import { Icone } from "@/componentes/Icone";

/**
 * "Nada marcado nesta semana" (prancha 11). "Pedir sugestões" leva ao assistente do Início, já
 * no "O que falta planejar?".
 */
export function SemanaVazia({ aoAdicionar }: { aoAdicionar: () => void }) {
  return (
    <section className="mt-8 flex flex-col items-center rounded-painel border border-dashed border-borda px-5 py-10 text-center sm:px-8 sm:py-14">
      <span aria-hidden="true" className="grid size-14 place-items-center rounded-full bg-mar-claro text-mar">
        <Icone nome="cal" tamanho={24} />
      </span>
      <h2 className="mt-4 text-titulo-cartao">Nada marcado nesta semana</h2>
      <p className="mt-2 max-w-[320px] text-texto-suave">Adicione algo à mão ou peça ideias ao assistente.</p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <Botao onClick={aoAdicionar}>
          <Icone nome="mais" tamanho={18} />
          Nova atividade
        </Botao>
        <BotaoLink href="/?pedir=sugestoes" variante="secundario">
          Pedir sugestões
        </BotaoLink>
      </div>
    </section>
  );
}
