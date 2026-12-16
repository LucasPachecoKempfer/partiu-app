"use client";

import { useState } from "react";
import type { ResumoDoDestino } from "@/catalogo";
import type { ProgramaOuIdeia } from "@/catalogo/esquema";
// Direto do arquivo, e não de "@/catalogo": o índice traz todos os destinos para o navegador.
import { IDEIAS_GENERICAS } from "@/catalogo/ideias-genericas";
import { sugestoesDoPlano, type SugestaoParaVoce } from "@/dominio/sugestoes";
import { useProgramasDispensados } from "@/ganchos/useProgramasDispensados";
import { useProgramasDoDestino } from "@/ganchos/useProgramasDoDestino";
import type { PlanoCarregado } from "@/ganchos/useCronograma";
import type { Atividade } from "@/repositorio/tipos";

export type SugestaoNaTela = SugestaoParaVoce<Atividade, ProgramaOuIdeia>;

/**
 * As Sugestões para você do Início: o que a pessoa guardou e os programas do catálogo do destino
 * da viagem (ou só as ideias genéricas, para destino livre).
 *
 * "Agora não" vale diferente para os dois. Uma atividade da pessoa volta quando a página
 * recarrega: ela mesma guardou a ideia. Um programa do catálogo não volta nesta viagem.
 */
export function useSugestoesParaVoce(plano: PlanoCarregado, agora: Date, destinos: readonly ResumoDoDestino[]) {
  const { viagem, atividades, bloqueados } = plano;
  const slug = destinos.find((destino) => destino.id === viagem.destino_id)?.slug ?? null;
  const programasDoDestino = useProgramasDoDestino(slug);
  const [programasDispensados, dispensarPrograma] = useProgramasDispensados(viagem.id);
  const [atividadesDispensadas, setAtividadesDispensadas] = useState<ReadonlySet<string>>(() => new Set());

  const sugestoes: SugestaoNaTela[] = sugestoesDoPlano(
    { viagem, atividades, bloqueados, agora },
    new Set([...atividadesDispensadas, ...programasDispensados]),
    { programas: [...programasDoDestino, ...IDEIAS_GENERICAS], gostos: viagem.gostos },
  );

  function dispensar(sugestao: SugestaoNaTela) {
    if (sugestao.origem === "catalogo") dispensarPrograma(sugestao.programa.id);
    else setAtividadesDispensadas((anteriores) => new Set(anteriores).add(sugestao.atividade.id));
  }

  return { sugestoes, dispensar };
}
