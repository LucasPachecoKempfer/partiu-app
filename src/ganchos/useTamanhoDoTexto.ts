"use client";

import { useSyncExternalStore } from "react";
import { atributoDoTamanho, tamanhoDoTexto, TAMANHO_PADRAO, type TamanhoDoTexto } from "@/dominio/tamanho-do-texto";

/**
 * O tamanho do texto neste navegador. Fica no localStorage nos dois modos: sem conta, é o único
 * lugar; com conta, guarda a última escolha para a página abrir no tamanho certo, e o layout
 * acerta pelo valor da conta a cada página (src/componentes/AcertarTamanhoDoTexto.tsx).
 */
const CHAVE = "partiu:tamanho-texto";
const EVENTO = "partiu:tamanho-texto";

function ler(): TamanhoDoTexto {
  return tamanhoDoTexto(localStorage.getItem(CHAVE));
}

function aplicar(tamanho: TamanhoDoTexto) {
  const atributo = atributoDoTamanho(tamanho);
  if (atributo) document.documentElement.setAttribute("data-texto", atributo);
  else document.documentElement.removeAttribute("data-texto");
}

/** Outra aba que troca o tamanho avisa pelo evento "storage"; esta aba, pelo nosso evento. */
function assinar(avisar: () => void) {
  const aplicarEAvisar = () => {
    aplicar(ler());
    avisar();
  };
  aplicar(ler());
  window.addEventListener(EVENTO, aplicarEAvisar);
  window.addEventListener("storage", aplicarEAvisar);
  return () => {
    window.removeEventListener(EVENTO, aplicarEAvisar);
    window.removeEventListener("storage", aplicarEAvisar);
  };
}

/** Guarda neste navegador e aplica na página, nesta aba e no que estiver ouvindo. */
export function guardarTamanhoDoTexto(tamanho: TamanhoDoTexto) {
  localStorage.setItem(CHAVE, tamanho);
  aplicar(tamanho);
  window.dispatchEvent(new Event(EVENTO));
}

/** Aplica na página o tamanho guardado neste navegador. */
export function aplicarTamanhoGuardado() {
  aplicar(ler());
}

/** O tamanho de agora. No servidor e na primeira renderização, o padrão. */
export function useTamanhoDoTexto(): TamanhoDoTexto {
  return useSyncExternalStore(assinar, ler, () => TAMANHO_PADRAO);
}
