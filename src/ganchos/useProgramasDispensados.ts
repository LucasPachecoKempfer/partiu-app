"use client";

import { z } from "zod";
import { id } from "@/esquemas/comum";
import { lerLista, useListaNoNavegador } from "./useListaNoNavegador";

/** Bem mais que os programas de um destino com as ideias genéricas; o teto só segura lixo. */
const MAXIMO_GUARDADO = 500;

const listaDeIds = z.array(id).max(MAXIMO_GUARDADO);

/**
 * Os programas do catálogo que a pessoa dispensou com "Agora não" (ou o x do assistente) nesta
 * viagem. Ficam guardados no navegador para o mesmo programa não voltar a cada visita ao Início
 * (docs/plano-etapa-3.md, decisão 6).
 */
export function useProgramasDispensados(viagemId: string) {
  return useListaNoNavegador(`partiu-agora-nao-${viagemId}`, listaDeIds, MAXIMO_GUARDADO);
}

/** A lista guardada, ou vazia quando o que há não é uma lista de ids. */
export function lerDispensados(texto: string | null): string[] {
  return lerLista(texto, listaDeIds);
}
