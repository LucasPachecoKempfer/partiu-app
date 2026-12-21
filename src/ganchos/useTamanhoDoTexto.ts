"use client";

import { useSyncExternalStore } from "react";
import { atributoDoTamanho, tamanhoDoTexto, TAMANHO_PADRAO, type TamanhoDoTexto } from "@/dominio/tamanho-do-texto";
import { guardarNoNavegador, lerDoNavegador } from "./armazenamento-do-navegador";

/**
 * O tamanho do texto neste navegador. Fica no localStorage nos dois modos (ou só na memória da
 * aba, se o navegador recusar o armazenamento): sem conta, é o único
 * lugar; com conta, guarda a última escolha para a página abrir no tamanho certo, e o layout
 * acerta pelo valor da conta a cada página (src/componentes/AcertarTamanhoDoTexto.tsx).
 */
const CHAVE = "partiu:tamanho-texto";
const EVENTO = "partiu:tamanho-texto";

/**
 * A escolha que o navegador não deixou guardar (armazenamento bloqueado ou cheio). Sem ela, a
 * leitura devolveria o tamanho velho ou o padrão, e o botão Aa não mudaria nada. Vale nesta aba
 * até recarregar a página.
 */
let escolhaNaoGuardada: TamanhoDoTexto | null = null;

/** O tamanho guardado neste navegador (ou a escolha que ele não deixou guardar), ou o padrão. */
export function lerTamanhoGuardado(): TamanhoDoTexto {
  return escolhaNaoGuardada ?? tamanhoDoTexto(lerDoNavegador(CHAVE));
}

function aplicar(tamanho: TamanhoDoTexto) {
  const atributo = atributoDoTamanho(tamanho);
  if (atributo) document.documentElement.setAttribute("data-texto", atributo);
  else document.documentElement.removeAttribute("data-texto");
}

/** Outra aba que troca o tamanho avisa pelo evento "storage"; esta aba, pelo nosso evento. */
function assinar(avisar: () => void) {
  const aplicarEAvisar = () => {
    aplicar(lerTamanhoGuardado());
    avisar();
  };
  const aoMudarEmOutraAba = (evento: StorageEvent) => {
    // Outra aba guardou um tamanho (ou apagou o localStorage, quando key é null): o que está
    // guardado volta a valer sobre a escolha desta aba.
    if (evento.key === CHAVE || evento.key === null) escolhaNaoGuardada = null;
    aplicarEAvisar();
  };
  aplicar(lerTamanhoGuardado());
  window.addEventListener(EVENTO, aplicarEAvisar);
  window.addEventListener("storage", aoMudarEmOutraAba);
  return () => {
    window.removeEventListener(EVENTO, aplicarEAvisar);
    window.removeEventListener("storage", aoMudarEmOutraAba);
  };
}

/** Guarda neste navegador e aplica na página, nesta aba e no que estiver ouvindo. */
export function guardarTamanhoDoTexto(tamanho: TamanhoDoTexto) {
  escolhaNaoGuardada = guardarNoNavegador(CHAVE, tamanho) ? null : tamanho;
  aplicar(tamanho);
  window.dispatchEvent(new Event(EVENTO));
}

/** Aplica na página o tamanho guardado neste navegador. */
export function aplicarTamanhoGuardado() {
  aplicar(lerTamanhoGuardado());
}

/** O tamanho de agora. No servidor e na primeira renderização, o padrão. */
export function useTamanhoDoTexto(): TamanhoDoTexto {
  return useSyncExternalStore(assinar, lerTamanhoGuardado, () => TAMANHO_PADRAO);
}
