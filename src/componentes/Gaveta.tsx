"use client";

import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";
import { BotaoIcone } from "./Botao";

/**
 * Gaveta lateral (Nova atividade, pranchas 07 e 08): título, corpo que rola e rodapé fixo.
 * Usa <dialog> nativo: prende o foco, fecha com Esc e escurece o fundo sem código extra.
 * Também fecha com um clique fora dela, no fundo escurecido.
 * Ao abrir, o foco vai para o elemento com o atributo data-foco-inicial, se houver.
 */
export function Gaveta({
  aberta,
  aoFechar,
  titulo,
  rodape,
  travada = false,
  children,
}: {
  aberta: boolean;
  aoFechar: () => void;
  titulo: string;
  /** Botões de baixo ("Cancelar", "Salvar no cronograma"). */
  rodape?: ReactNode;
  /** Enquanto salva: Esc, o x e o clique fora não fecham, para ninguém achar que cancelou. */
  travada?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Onde o clique começou. Arrastar a seleção de um campo até o fundo não deve fechar.
  const cliqueComecouNoFundo = useRef(false);

  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    if (aberta && !dialogo.open) {
      dialogo.showModal();
      dialogo.querySelector<HTMLElement>("[data-foco-inicial]")?.focus();
    }
    if (!aberta && dialogo.open) dialogo.close();
  }, [aberta]);

  // O conteúdo ocupa a gaveta inteira, então um clique cujo alvo é o próprio <dialog>
  // só pode ter caído no fundo escurecido (::backdrop), fora da gaveta.
  function lembrarOndeComecou(evento: MouseEvent<HTMLDialogElement>) {
    cliqueComecouNoFundo.current = evento.target === evento.currentTarget;
  }

  function fecharSeClicouFora(evento: MouseEvent<HTMLDialogElement>) {
    const clicouFora = cliqueComecouNoFundo.current && evento.target === evento.currentTarget;
    if (clicouFora && !travada) aoFechar();
  }

  return (
    <dialog
      ref={ref}
      onClose={aoFechar}
      onCancel={(evento) => {
        if (travada) evento.preventDefault();
      }}
      onMouseDown={lembrarOndeComecou}
      onClick={fecharSeClicouFora}
      aria-label={titulo}
      // open:flex e não flex: uma classe de display sempre ligada venceria o display:none
      // que o navegador dá ao dialog fechado, e a gaveta ficaria na tela.
      // 100% e não 100vw: o vw conta a faixa da barra de rolagem (scrollbar-gutter no html)
      // e, em tela estreita, a gaveta passaria da borda esquerda.
      // text-left e text-corpo: o dialog herda o texto de onde está no HTML, mesmo aberto
      // por cima de tudo, e uma gaveta aberta de um rodapé centralizado viria centralizada.
      className="fixed inset-y-0 right-0 left-auto m-0 h-full max-h-none w-[min(540px,100%)] max-w-none flex-col bg-cartao p-0 text-left text-corpo text-texto shadow-2xl backdrop:bg-texto/30 open:flex"
    >
      <div className="flex items-center justify-between px-5 pb-1 pt-5 sm:px-8">
        <h2 className="text-titulo-secao">{titulo}</h2>
        <BotaoIcone icone="x" rotulo="Fechar" onClick={aoFechar} disabled={travada} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4 pt-3 sm:px-8">{children}</div>
      {/* No celular os botões ficam um sobre o outro, com a ação principal em cima. */}
      {rodape && (
        <div className="flex flex-col-reverse gap-3 border-t border-borda px-5 py-4 sm:flex-row sm:justify-end sm:px-8">
          {rodape}
        </div>
      )}
    </dialog>
  );
}
