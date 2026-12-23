"use client";

import { useEffect, useState } from "react";
import { useGravandoNoPlano } from "@/ganchos/useGravandoNoPlano";
import { BolinhasDosTurnos } from "./BolinhasDosTurnos";

/** Gravação que volta antes disso não mostra o aviso, para ele não piscar a cada toque. */
const ESPERA_PARA_APARECER_EM_MS = 300;

/**
 * "Salvando…" no canto de baixo, à direita, enquanto uma gravação do plano não volta. Com conta,
 * cada toque vai ao servidor; com a internet lenta, sem o aviso, a tela fica parada e o toque
 * parece não ter pegado. Sem conta (plano no IndexedDB), ou com a internet boa, a gravação volta
 * antes de 300 ms e o aviso nem aparece.
 *
 * O aviso com Desfazer, que vem depois da gravação, fica no meio, embaixo (no celular, na largura
 * toda e por cima deste); o canto esquerdo é do selo do Next no `npm run dev`.
 */
export function AvisoSalvando() {
  const gravando = useGravandoNoPlano();
  const [passouDaEspera, setPassouDaEspera] = useState(false);

  // O texto só entra depois da espera: se entrasse na hora, mesmo invisível, o leitor de tela
  // anunciaria "Salvando…" a cada toque.
  useEffect(() => {
    if (!gravando) return;
    const relogio = setTimeout(() => setPassouDaEspera(true), ESPERA_PARA_APARECER_EM_MS);
    return () => {
      clearTimeout(relogio);
      setPassouDaEspera(false);
    };
  }, [gravando]);

  return (
    // A região fica sempre na página, para o leitor de tela anunciar quando o texto aparece.
    <div role="status" className="pointer-events-none fixed right-4 bottom-4 z-40 sm:right-6 sm:bottom-6">
      {gravando && passouDaEspera && (
        <p className="flex animate-surgir items-center gap-2.5 rounded-full border border-borda bg-cartao px-4 py-2 text-menor font-semibold shadow-[0_8px_24px_rgb(31_42_46/0.12)]">
          <BolinhasDosTurnos tamanho="pequeno" />
          Salvando…
        </p>
      )}
    </div>
  );
}
