"use client";

import { AvisoQueSome } from "./AvisoQueSome";

/**
 * Aviso que aparece depois de adicionar ou apagar, com Desfazer (prancha 11). Some sozinho.
 * `aoSumir` precisa ser estável (useCallback): se mudar a cada render, a contagem recomeça.
 */
export function AvisoDesfazer({
  mensagem,
  aoDesfazer,
  aoSumir,
  duracaoMs,
}: {
  mensagem: string;
  aoDesfazer: () => void;
  aoSumir: () => void;
  duracaoMs?: number;
}) {
  return (
    <AvisoQueSome
      mensagem={mensagem}
      aoSumir={aoSumir}
      acao={{ rotulo: "Desfazer", aoClicar: aoDesfazer }}
      duracaoMs={duracaoMs}
    />
  );
}
