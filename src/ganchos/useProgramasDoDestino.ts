"use client";

import { useEffect, useState } from "react";
import { carregarProgramas } from "@/catalogo/carregar-destino";
import type { Programa } from "@/catalogo/esquema";

const SEM_PROGRAMAS: Programa[] = [];

/**
 * Os programas do destino da viagem, carregados quando a tela abre. Enquanto carregam, e para
 * destino livre (slug null), a lista vem vazia: as sugestões seguem com as ideias genéricas.
 */
export function useProgramasDoDestino(slug: string | null): Programa[] {
  const [carregados, setCarregados] = useState<{ slug: string; programas: Programa[] } | null>(null);

  useEffect(() => {
    if (!slug) return;
    let telaFechou = false;
    carregarProgramas(slug)
      .then((programas) => {
        if (!telaFechou) setCarregados({ slug, programas });
      })
      // Sem rede, o arquivo do destino não chega: as sugestões ficam só com as ideias genéricas.
      .catch((erro) => console.error("Não deu para carregar os programas do destino", slug, erro));
    return () => {
      telaFechou = true;
    };
  }, [slug]);

  // Trocou de destino: até chegar a lista nova, nada da antiga.
  return carregados?.slug === slug ? carregados.programas : SEM_PROGRAMAS;
}
