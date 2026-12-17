"use client";

import type { ResumoDoDestino } from "@/catalogo";
import type { ProgramaOuIdeia } from "@/catalogo/esquema";
// Direto do arquivo, e não de "@/catalogo": o índice traz todos os destinos para o navegador.
import { IDEIAS_GENERICAS } from "@/catalogo/ideias-genericas";
import { useProgramasDispensados } from "@/ganchos/useProgramasDispensados";
import { useProgramasDoDestino } from "@/ganchos/useProgramasDoDestino";

export type ProgramasDaViagem = {
  /** Os programas do destino da viagem e depois as ideias genéricas (só elas, para destino livre). */
  programas: readonly ProgramaOuIdeia[];
  /** Os dispensados com "Agora não", nas sugestões ou no x do assistente. */
  dispensados: ReadonlySet<string>;
  dispensar: (programaId: string) => void;
};

/**
 * O que o Início oferece do catálogo, para as Sugestões para você e o assistente usarem os mesmos
 * programas e o mesmo "Agora não". `destinos` são os resumos do catálogo, para achar o destino
 * da viagem sem trazer todos os programas.
 */
export function useProgramasDaViagem(
  viagem: { id: string; destino_id?: string | null },
  destinos: readonly ResumoDoDestino[],
): ProgramasDaViagem {
  const slug = destinos.find((destino) => destino.id === viagem.destino_id)?.slug ?? null;
  const programasDoDestino = useProgramasDoDestino(slug);
  const [dispensados, dispensar] = useProgramasDispensados(viagem.id);
  return { programas: [...programasDoDestino, ...IDEIAS_GENERICAS], dispensados, dispensar };
}
