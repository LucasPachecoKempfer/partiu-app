"use client";

import { useEffect } from "react";
import { Icone } from "./Icone";

/**
 * Aviso no rodapé da tela que some sozinho (prancha 11), com um botão opcional, como o Desfazer.
 * `aoSumir` precisa ser estável (useCallback): se mudar a cada render, a contagem recomeça.
 */
export function AvisoQueSome({
  mensagem,
  aoSumir,
  acao,
  duracaoMs = 6000,
}: {
  mensagem: string;
  aoSumir: () => void;
  acao?: { rotulo: string; aoClicar: () => void; apagado?: boolean };
  duracaoMs?: number;
}) {
  useEffect(() => {
    const temporizador = setTimeout(aoSumir, duracaoMs);
    return () => clearTimeout(temporizador);
  }, [aoSumir, duracaoMs]);

  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-4 z-50 flex sm:inset-x-auto sm:bottom-6 sm:left-1/2 sm:max-w-[440px] sm:-translate-x-1/2 items-center gap-4 rounded-cartao bg-texto px-5 py-3.5 text-branco shadow-xl"
    >
      <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-mar">
        <Icone nome="ok" tamanho={16} />
      </span>
      <span className="flex-1">{mensagem}</span>
      {acao && (
        <button
          type="button"
          onClick={acao.aoClicar}
          disabled={acao.apagado}
          className="shrink-0 font-bold text-mar-claro underline-offset-4 not-disabled:hover:underline disabled:opacity-50"
        >
          {acao.rotulo}
        </button>
      )}
    </div>
  );
}
