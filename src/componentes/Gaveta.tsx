"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { BotaoIcone } from "./Botao";

/**
 * Gaveta lateral (Nova atividade, pranchas 07 e 08).
 * Usa <dialog> nativo: prende o foco, fecha com Esc e escurece o fundo sem código extra.
 */
export function Gaveta({
  aberta,
  aoFechar,
  titulo,
  children,
}: {
  aberta: boolean;
  aoFechar: () => void;
  titulo: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    if (aberta && !dialogo.open) dialogo.showModal();
    if (!aberta && dialogo.open) dialogo.close();
  }, [aberta]);

  return (
    <dialog
      ref={ref}
      onClose={aoFechar}
      aria-label={titulo}
      className="fixed inset-y-0 right-0 left-auto m-0 h-full max-h-none w-[min(520px,100vw)] max-w-none bg-cartao p-0 text-texto shadow-2xl backdrop:bg-texto/30"
    >
      <div className="flex items-center justify-between border-b border-borda px-7 py-5">
        <h2 className="text-titulo-secao">{titulo}</h2>
        <BotaoIcone icone="x" rotulo="Fechar" onClick={aoFechar} />
      </div>
      <div className="px-7 py-6">{children}</div>
    </dialog>
  );
}
