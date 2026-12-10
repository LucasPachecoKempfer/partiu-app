"use client";

import { useSyncExternalStore } from "react";

export const TAMANHOS_TEXTO = [
  { valor: "100", rotulo: "Padrão" },
  { valor: "115", rotulo: "Grande, 115%" },
  { valor: "130", rotulo: "Maior, 130%" },
] as const;

type Tamanho = (typeof TAMANHOS_TEXTO)[number]["valor"];
const CHAVE = "partiu:tamanho-texto";
const EVENTO = "partiu:tamanho-texto";

function ler(): Tamanho {
  const salvo = localStorage.getItem(CHAVE);
  return salvo === "115" || salvo === "130" ? salvo : "100";
}

function aplicar(valor: Tamanho) {
  if (valor === "100") document.documentElement.removeAttribute("data-texto");
  else document.documentElement.setAttribute("data-texto", valor);
}

function assinar(aviso: () => void) {
  aplicar(ler());
  window.addEventListener(EVENTO, aviso);
  window.addEventListener("storage", aviso);
  return () => {
    window.removeEventListener(EVENTO, aviso);
    window.removeEventListener("storage", aviso);
  };
}

function escolher(valor: Tamanho) {
  localStorage.setItem(CHAVE, valor);
  aplicar(valor);
  window.dispatchEvent(new Event(EVENTO));
}

/**
 * Botão Aa: 100, 115 ou 130%, vale para o site inteiro.
 * Sem conta fica no navegador; com conta vai para perfil.tamanho_texto (etapa 2).
 */
export function SeletorTamanhoTexto({ variante = "compacto" }: { variante?: "compacto" | "cartoes" }) {
  const atual = useSyncExternalStore(assinar, ler, () => "100" as Tamanho);

  if (variante === "compacto") {
    const indice = TAMANHOS_TEXTO.findIndex((tamanho) => tamanho.valor === atual);
    const proximo = TAMANHOS_TEXTO[(indice + 1) % TAMANHOS_TEXTO.length];
    return (
      <button
        type="button"
        onClick={() => escolher(proximo.valor)}
        aria-label={`Tamanho do texto: ${TAMANHOS_TEXTO[indice].rotulo}. Trocar para ${proximo.rotulo}`}
        className="inline-flex h-11 min-w-11 items-center justify-center rounded-[12px] border-[1.5px] border-borda bg-cartao px-3 font-titulo font-bold"
      >
        Aa
      </button>
    );
  }

  return (
    <div role="radiogroup" aria-label="Tamanho do texto" className="grid grid-cols-3 gap-3">
      {TAMANHOS_TEXTO.map((tamanho, posicao) => {
        const marcado = tamanho.valor === atual;
        return (
          <button
            key={tamanho.valor}
            type="button"
            role="radio"
            aria-checked={marcado}
            onClick={() => escolher(tamanho.valor)}
            className={`flex flex-col items-center gap-0.5 rounded-cartao border-[1.5px] py-4 ${
              marcado ? "border-mar bg-mar-claro text-mar" : "border-borda bg-cartao text-texto"
            }`}
          >
            <span className={`font-titulo font-bold ${["text-[22px]", "text-[26px]", "text-[30px]"][posicao]}`}>Aa</span>
            <span className="text-menor">{tamanho.rotulo}</span>
          </button>
        );
      })}
    </div>
  );
}
