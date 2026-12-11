"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { BotaoIcone } from "./Botao";

/**
 * Gaveta lateral (Nova atividade, pranchas 07 e 08): título, corpo que rola e rodapé fixo.
 * Usa <dialog> nativo: prende o foco, fecha com Esc e escurece o fundo sem código extra.
 * Ao abrir, o foco vai para o elemento com o atributo data-foco-inicial, se houver.
 */
export function Gaveta({
  aberta,
  aoFechar,
  titulo,
  rodape,
  children,
}: {
  aberta: boolean;
  aoFechar: () => void;
  titulo: string;
  /** Botões de baixo ("Cancelar", "Salvar no cronograma"). */
  rodape?: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    if (aberta && !dialogo.open) {
      dialogo.showModal();
      dialogo.querySelector<HTMLElement>("[data-foco-inicial]")?.focus();
    }
    if (!aberta && dialogo.open) dialogo.close();
  }, [aberta]);

  return (
    <dialog
      ref={ref}
      onClose={aoFechar}
      aria-label={titulo}
      // open:flex e não flex: uma classe de display sempre ligada venceria o display:none
      // que o navegador dá ao dialog fechado, e a gaveta ficaria na tela.
      className="fixed inset-y-0 right-0 left-auto m-0 h-full max-h-none w-[min(540px,100vw)] max-w-none flex-col bg-cartao p-0 text-texto shadow-2xl backdrop:bg-texto/30 open:flex"
    >
      <div className="flex items-center justify-between px-8 pb-2 pt-6">
        <h2 className="text-titulo-secao">{titulo}</h2>
        <BotaoIcone icone="x" rotulo="Fechar" onClick={aoFechar} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-8 py-4">{children}</div>
      {rodape && <div className="flex justify-end gap-3 border-t border-borda px-8 py-5">{rodape}</div>}
    </dialog>
  );
}
