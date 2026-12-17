"use client";

import { useState } from "react";
import type { ProgramaOuIdeia } from "@/catalogo/esquema";
import { sugestoesDoPlano, type SugestaoParaVoce } from "@/dominio/sugestoes";
import type { PlanoCarregado } from "@/ganchos/useCronograma";
import type { Atividade } from "@/repositorio/tipos";
import type { ProgramasDaViagem } from "./useProgramasDaViagem";

export type SugestaoNaTela = SugestaoParaVoce<Atividade, ProgramaOuIdeia>;

/**
 * As Sugestões para você do Início: o que a pessoa guardou e os programas do catálogo do destino
 * da viagem (ou só as ideias genéricas, para destino livre).
 *
 * "Agora não" vale diferente para os dois. Uma atividade da pessoa volta quando a página
 * recarrega: ela mesma guardou a ideia. Um programa do catálogo não volta nesta viagem.
 */
export function useSugestoesParaVoce(plano: PlanoCarregado, agora: Date, catalogo: ProgramasDaViagem) {
  const { viagem, atividades, bloqueados } = plano;
  const [atividadesDispensadas, setAtividadesDispensadas] = useState<ReadonlySet<string>>(() => new Set());

  const sugestoes: SugestaoNaTela[] = sugestoesDoPlano(
    { viagem, atividades, bloqueados, agora },
    new Set([...atividadesDispensadas, ...catalogo.dispensados]),
    { programas: catalogo.programas, gostos: viagem.gostos },
  );

  function dispensar(sugestao: SugestaoNaTela) {
    if (sugestao.origem === "catalogo") catalogo.dispensar(sugestao.programa.id);
    else setAtividadesDispensadas((anteriores) => new Set(anteriores).add(sugestao.atividade.id));
  }

  return { sugestoes, dispensar };
}
