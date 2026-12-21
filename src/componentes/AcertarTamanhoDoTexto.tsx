"use client";

import { useLayoutEffect } from "react";
import type { TamanhoDoTexto } from "@/dominio/tamanho-do-texto";
import { aplicarTamanhoGuardado, guardarTamanhoDoTexto } from "@/ganchos/useTamanhoDoTexto";

/**
 * Deixa a página e o botão Aa no mesmo tamanho de texto quando a pessoa entra ou sai da conta.
 *
 * Com conta, o tamanho da conta vale mais que o deste navegador: o servidor já desenha o <html>
 * nele (src/app/layout.tsx), e aqui ele passa para o tamanho guardado neste navegador (o
 * localStorage, ou a memória da aba quando ele está bloqueado), de onde o botão Aa lê. Ao sair,
 * o <html> perde o atributo da conta, e aqui volta o tamanho guardado neste navegador.
 *
 * É um efeito de layout para rodar antes de qualquer useEffect: o botão Aa assina o tamanho num
 * efeito comum e aplica o tamanho guardado, que já precisa ser o da conta.
 */
export function AcertarTamanhoDoTexto({ daConta }: { daConta: TamanhoDoTexto | null }) {
  useLayoutEffect(() => {
    if (daConta) guardarTamanhoDoTexto(daConta);
    else aplicarTamanhoGuardado();
  }, [daConta]);
  return null;
}
