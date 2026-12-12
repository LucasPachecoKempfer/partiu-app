"use client";

import { useLayoutEffect, useRef, type MouseEvent, type ReactNode } from "react";

/**
 * Caixa no meio da tela, por cima de tudo (ConfirmarApagar, RenomearAtividade). Usa <dialog>
 * nativo, como a Gaveta: prende o foco, fecha com Esc e com um clique no fundo escurecido.
 * Ao abrir, o foco vai para o elemento com data-foco-inicial. Num campo de texto, o texto já
 * vem selecionado, para a pessoa digitar por cima.
 */
export function CaixaDeDialogo({
  aberta,
  aoFechar,
  idDoTitulo,
  idDaDescricao,
  children,
}: {
  aberta: boolean;
  /** Esc ou clique no fundo. Para quem abriu, é o mesmo que Cancelar. */
  aoFechar: () => void;
  /** O id do título dentro da caixa, que o leitor de tela anuncia ao abrir. */
  idDoTitulo: string;
  idDaDescricao?: string;
  children: ReactNode;
}) {
  const referencia = useRef<HTMLDialogElement>(null);
  // Onde o clique começou: arrastar de dentro da caixa até o fundo não deve fechar.
  const cliqueComecouNoFundo = useRef(false);

  // Antes de a tela ser pintada (por isso layout effect): quem fecha a caixa em geral esvazia o
  // conteúdo junto (o título some), e assim a caixa vazia nunca aparece.
  useLayoutEffect(() => {
    const dialogo = referencia.current;
    if (!dialogo) return;
    if (aberta && !dialogo.open) {
      dialogo.showModal();
      focarOInicial(dialogo);
    }
    if (!aberta && dialogo.open) dialogo.close();
  }, [aberta]);

  function lembrarOndeComecou(evento: MouseEvent<HTMLDialogElement>) {
    cliqueComecouNoFundo.current = evento.target === evento.currentTarget;
  }

  // O conteúdo ocupa a caixa inteira: um clique no próprio <dialog> caiu no fundo escurecido.
  function fecharSeClicouFora(evento: MouseEvent<HTMLDialogElement>) {
    if (cliqueComecouNoFundo.current && evento.target === evento.currentTarget) aoFechar();
  }

  return (
    <dialog
      ref={referencia}
      onClose={aoFechar}
      onMouseDown={lembrarOndeComecou}
      onClick={fecharSeClicouFora}
      aria-labelledby={idDoTitulo}
      aria-describedby={idDaDescricao}
      className="m-auto w-[min(440px,calc(100%-40px))] rounded-[24px] bg-cartao p-0 text-texto shadow-2xl backdrop:bg-texto/30"
    >
      {children}
    </dialog>
  );
}

function focarOInicial(dialogo: HTMLDialogElement) {
  const inicial = dialogo.querySelector<HTMLElement>("[data-foco-inicial]");
  inicial?.focus();
  if (inicial instanceof HTMLInputElement) inicial.select();
}
