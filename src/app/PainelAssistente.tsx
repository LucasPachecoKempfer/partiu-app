import { Botao } from "@/componentes/Botao";
import { Icone } from "@/componentes/Icone";

/**
 * O lugar do Assistente no Início (prancha 03), já com a cara final, mas desligado: a conversa,
 * o Falar e a caixa de texto chegam com a IA, na etapa 3 (docs/plano-mvp.md).
 * É o maior bloco da tela: no desktop, cresce até o fim da janela (o pai é flex em coluna).
 */
export function PainelAssistente() {
  return (
    <section
      aria-labelledby="titulo-do-assistente"
      className="flex min-h-[440px] flex-col overflow-hidden rounded-[28px] border border-borda bg-cartao lg:min-h-[360px] lg:flex-1"
    >
      <header className="flex items-center justify-between gap-4 border-b border-borda py-3.5 pl-5 pr-3 sm:pl-[26px] sm:pr-4">
        <h2 id="titulo-do-assistente" className="flex items-center gap-3 text-titulo-cartao">
          <Icone nome="brilho" tamanho={22} className="text-mar" />
          Assistente
        </h2>
        <Botao variante="texto" compacto disabled>
          Nova conversa
        </Botao>
      </header>

      <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-8 text-center">
        <span className="mb-2 grid size-14 place-items-center rounded-full bg-mar-claro text-mar">
          <Icone nome="brilho" tamanho={26} />
        </span>
        <p className="text-titulo-cartao font-bold">O assistente chega em breve</p>
        <p className="max-w-md text-texto-suave">
          Você vai falar ou escrever o que quer fazer, e ele sugere programas que cabem nos turnos
          livres. Por enquanto, monte os dias em Ver a semana.
        </p>
      </div>

      <footer className="flex flex-wrap items-center gap-3 border-t border-borda px-5 pb-5 pt-3.5 sm:flex-nowrap sm:px-[18px] sm:pb-[18px]">
        <button
          type="button"
          disabled
          className="inline-flex h-14 shrink-0 items-center gap-2 rounded-full bg-mar px-6 font-semibold text-branco disabled:opacity-50"
        >
          <Icone nome="microfone" />
          Falar
        </button>
        <div className="flex h-14 min-w-0 flex-1 basis-60 items-center rounded-full border-[1.5px] border-borda bg-cartao pl-5 pr-1.5 opacity-60">
          <input
            type="text"
            disabled
            aria-label="Escreva o que você quer fazer"
            placeholder="Ou escreva o que você quer fazer"
            className="min-w-0 flex-1 bg-transparent text-texto placeholder:text-texto-suave"
          />
          <button
            type="button"
            disabled
            aria-label="Enviar"
            className="grid size-11 shrink-0 place-items-center rounded-full bg-chip text-texto"
          >
            <Icone nome="seta" tamanho={18} />
          </button>
        </div>
      </footer>
    </section>
  );
}
