"use client";

import { useState } from "react";
import { anotarFalhas, mensagemParaMostrar, NENHUMA_FALHA_VISTA, type Falha } from "./falha-mais-nova";

/**
 * A mensagem que vai no alto da tela: a da falha mais nova entre as que a tela guarda
 * (./falha-mais-nova.ts). Anota durante o desenho, e não num efeito, para a falha nova já aparecer
 * no mesmo desenho em que chegou: é o jeito que a documentação do React dá para guardar algo dos
 * desenhos anteriores.
 */
export function useErroMaisNovo(...falhas: (Falha | null)[]): string | null {
  const [vistas, setVistas] = useState(() => anotarFalhas(NENHUMA_FALHA_VISTA, falhas));
  const anotadas = anotarFalhas(vistas, falhas);
  if (anotadas !== vistas) setVistas(anotadas);
  return mensagemParaMostrar(anotadas, falhas);
}
