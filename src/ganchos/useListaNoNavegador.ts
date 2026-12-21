"use client";

import { useState } from "react";
import type { z } from "zod";
import { guardarNoNavegador, lerDoNavegador } from "./armazenamento-do-navegador";

/**
 * Uma lista de textos guardada no localStorage, como um conjunto: o "Agora não" dos programas e o
 * "Não precisa" das perguntas do assistente. Fica só no navegador, nos dois modos, porque é uma
 * preferência de tela e não vai para a conta. Guarda os últimos `maximo` itens. Se o navegador
 * recusar o armazenamento, a lista vale até recarregar a página.
 */
export function useListaNoNavegador(chave: string, esquemaDaLista: z.ZodType<string[]>, maximo: number) {
  const [itens, setItens] = useState<ReadonlySet<string>>(
    () => new Set(lerLista(lerDoNavegador(chave), esquemaDaLista)),
  );

  function acrescentar(item: string) {
    const novos = new Set(itens).add(item);
    setItens(novos);
    guardarNoNavegador(chave, JSON.stringify([...novos].slice(-maximo)));
  }

  return [itens, acrescentar] as const;
}

/**
 * A lista guardada, ou vazia quando não há nada ou o que há não passa no esquema (editado à mão,
 * ou de uma versão antiga). Nesse caso a pessoa só volta a ver o que tinha dispensado.
 */
export function lerLista(texto: string | null, esquemaDaLista: z.ZodType<string[]>): string[] {
  if (!texto) return [];
  try {
    const lida = esquemaDaLista.safeParse(JSON.parse(texto));
    return lida.success ? lida.data : [];
  } catch {
    return []; // não era JSON
  }
}
