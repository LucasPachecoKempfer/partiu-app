"use client";

import { useState } from "react";
import type { z } from "zod";

/**
 * Uma lista de textos guardada no localStorage, como um conjunto: o "Agora não" dos programas e o
 * "Não precisa" das perguntas do assistente. Fica só no navegador, nos dois modos, porque é uma
 * preferência de tela e não vai para a conta. Guarda os últimos `maximo` itens.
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

// O navegador pode recusar o localStorage (modo privado de alguns navegadores, cota cheia). Sem
// ele, a lista vale até recarregar a página.
function lerDoNavegador(chave: string): string | null {
  try {
    return localStorage.getItem(chave);
  } catch (erro) {
    console.warn("Não deu para ler a lista guardada", chave, erro);
    return null;
  }
}

function guardarNoNavegador(chave: string, valor: string) {
  try {
    localStorage.setItem(chave, valor);
  } catch (erro) {
    console.warn("Não deu para guardar a lista", chave, erro);
  }
}
