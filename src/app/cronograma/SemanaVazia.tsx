import { Botao } from "@/componentes/Botao";
import { Icone } from "@/componentes/Icone";

/**
 * "Nada marcado nesta semana" (prancha 11). Sem o "Pedir sugestões": o assistente
 * só chega na etapa 3.
 */
export function SemanaVazia({ aoAdicionar }: { aoAdicionar: () => void }) {
  return (
    <section className="mt-8 flex flex-col items-center rounded-painel border border-dashed border-borda px-5 py-10 text-center sm:px-8 sm:py-14">
      <span aria-hidden="true" className="grid size-14 place-items-center rounded-full bg-mar-claro text-mar">
        <Icone nome="cal" tamanho={24} />
      </span>
      <h2 className="mt-4 text-titulo-cartao">Nada marcado nesta semana</h2>
      <p className="mt-2 max-w-[320px] text-texto-suave">Adicione um programa e ele aparece no turno escolhido.</p>
      <Botao onClick={aoAdicionar} className="mt-5">
        <Icone nome="mais" tamanho={18} />
        Nova atividade
      </Botao>
    </section>
  );
}
