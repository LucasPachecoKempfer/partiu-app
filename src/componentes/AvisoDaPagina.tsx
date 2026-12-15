"use client";

import { useCallback, useEffect, useState } from "react";
import { AvisoQueSome } from "./AvisoQueSome";

/**
 * O aviso que uma ação de servidor deixa para a página seguinte pelo endereço (`?aviso=`), como
 * "Senha trocada." depois de criar a nova senha. Aparece uma vez e some sozinho.
 */
export function AvisoDaPagina({ mensagem }: { mensagem: string }) {
  const [visivel, setVisivel] = useState(true);
  const esconder = useCallback(() => setVisivel(false), []);

  useEffect(() => {
    // Tira o ?aviso= do endereço: recarregar a página, ou voltar para ela, não mostra o aviso de novo.
    const endereco = new URL(window.location.href);
    endereco.searchParams.delete("aviso");
    window.history.replaceState(null, "", endereco);
  }, []);

  return visivel ? <AvisoQueSome mensagem={mensagem} aoSumir={esconder} /> : null;
}
