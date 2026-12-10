import { BotaoLink } from "./Botao";
import { Icone } from "./Icone";

/** Quando ainda não há férias salvas: convida a planejar. Usado no Início e no Cronograma. */
export function SemFerias() {
  return (
    <section className="mx-auto mt-16 flex max-w-md flex-col items-center text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-mar-claro text-mar">
        <Icone nome="cal" tamanho={26} />
      </span>
      <h1 className="mt-5 text-titulo-secao">Para onde vocês vão?</h1>
      <p className="mt-2 text-texto-suave">
        Escolha as datas e o ritmo das férias. Depois é só encaixar os programas na manhã, na tarde e
        na noite de cada dia.
      </p>
      <BotaoLink href="/ferias" className="mt-6">
        Planejar as férias
      </BotaoLink>
    </section>
  );
}
