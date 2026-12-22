"use client";

import { AvisoQueSome } from "./AvisoQueSome";

/**
 * Aviso que aparece depois de adicionar ou apagar, com Desfazer (prancha 11). Some sozinho.
 * `aoSumir` precisa ser estável (useCallback): se mudar a cada render, a contagem recomeça.
 * `desfazerApagado`: outra gravação ainda não voltou, e o toque não faria nada.
 */
export function AvisoDesfazer({
  mensagem,
  aoDesfazer,
  desfazerApagado = false,
  aoSumir,
  duracaoMs,
}: {
  mensagem: string;
  aoDesfazer: () => void;
  desfazerApagado?: boolean;
  aoSumir: () => void;
  duracaoMs?: number;
}) {
  return (
    <AvisoQueSome
      mensagem={mensagem}
      aoSumir={aoSumir}
      acao={{ rotulo: "Desfazer", aoClicar: aoDesfazer, apagado: desfazerApagado }}
      duracaoMs={duracaoMs}
    />
  );
}
