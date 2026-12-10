"use client";

import { useEffect } from "react";

/** Aviso que aparece depois de adicionar ou apagar, com Desfazer (prancha 11). Some sozinho. */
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
      className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-5 rounded-cartao bg-texto px-5 py-3.5 text-branco shadow-xl"
    >
      <span>{mensagem}</span>
      <button type="button" onClick={aoDesfazer} className="font-semibold text-mar-claro underline-offset-4 hover:underline">
        Desfazer
      </button>
    </div>
  );
}
