"use client";

import { useEffect } from "react";
import { Icone } from "./Icone";

/**
 * Aviso que aparece depois de adicionar ou apagar, com Desfazer (prancha 11). Some sozinho.
 * `aoSumir` precisa ser estável (useCallback): se mudar a cada render, a contagem recomeça.
 */
export function AvisoDesfazer({
  mensagem,
  aoDesfazer,
  aoSumir,
  duracaoMs = 6000,
}: {
  mensagem: string;
  aoDesfazer: () => void;
  aoSumir: () => void;
  duracaoMs?: number;
}) {
  useEffect(() => {
    const temporizador = setTimeout(aoSumir, duracaoMs);
    return () => clearTimeout(temporizador);
  }, [aoSumir, duracaoMs]);

  return (
    <div
      role="status"
      className="fixed bottom-6 left-1/2 z-50 flex max-w-[440px] -translate-x-1/2 items-center gap-4 rounded-cartao bg-texto px-5 py-3.5 text-branco shadow-xl"
    >
      <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-mar">
        <Icone nome="ok" tamanho={16} />
      </span>
      <span className="flex-1">{mensagem}</span>
      <button
        type="button"
        onClick={aoDesfazer}
        className="shrink-0 font-bold text-mar-claro underline-offset-4 hover:underline"
      >
        Desfazer
      </button>
    </div>
  );
}
