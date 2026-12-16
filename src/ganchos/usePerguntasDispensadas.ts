"use client";

import { z } from "zod";
import { lerLista, useListaNoNavegador } from "./useListaNoNavegador";

/** Uma pergunta por dia e tipo; 200 cobre uma viagem longa. */
const MAXIMO_GUARDADO = 200;

/** O id de uma pergunta proativa: o tipo e o dia, como "dia_vazio:2026-12-26". */
const idDaPergunta = z.string().regex(/^[a-z_]+:\d{4}-\d{2}-\d{2}$/);
const listaDePerguntas = z.array(idDaPergunta).max(MAXIMO_GUARDADO);

/**
 * As perguntas do assistente que a pessoa respondeu com "Não precisa" nesta viagem. Guardadas no
 * navegador, para a mesma pergunta não voltar a cada visita ao Início.
 */
export function usePerguntasDispensadas(viagemId: string) {
  return useListaNoNavegador(`partiu-perguntas-dispensadas-${viagemId}`, listaDePerguntas, MAXIMO_GUARDADO);
}

/** A lista guardada, ou vazia quando o que há não é uma lista de ids de pergunta. */
export function lerPerguntasDispensadas(texto: string | null): string[] {
  return lerLista(texto, listaDePerguntas);
}
