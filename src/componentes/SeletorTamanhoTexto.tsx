"use client";

import { TAMANHOS_DO_TEXTO, type TamanhoDoTexto } from "@/dominio/tamanho-do-texto";
import { guardarTamanhoDoTexto, useTamanhoDoTexto } from "@/ganchos/useTamanhoDoTexto";
import { useModoDoPlano } from "@/repositorio/ProvedorDoRepositorio";
import { salvarTamanhoDoTexto } from "@/servidor/acoes/minha-conta";

/**
 * Com conta, a escolha vai também para o perfil, para seguir a pessoa em outro computador. A página
 * já mudou de tamanho antes da resposta: se a conta não gravar, o tamanho vale neste navegador, e a
 * falha fica no console (a escolha da conta volta na próxima vez que a página abrir).
 */
async function guardarNaConta(tamanho: TamanhoDoTexto) {
  try {
    const resultado = await salvarTamanhoDoTexto(tamanho);
    if (!resultado.ok) console.error("O tamanho do texto não foi salvo na conta:", resultado.erro);
  } catch (erro) {
    console.error("O tamanho do texto não foi salvo na conta.", erro);
  }
}

/** Botão Aa: 100, 115 ou 130%, vale para o site inteiro. */
export function SeletorTamanhoTexto({ variante = "compacto" }: { variante?: "compacto" | "cartoes" }) {
  const atual = useTamanhoDoTexto();
  const modo = useModoDoPlano();

  function escolher(tamanho: TamanhoDoTexto) {
    guardarTamanhoDoTexto(tamanho);
    if (modo === "conta") void guardarNaConta(tamanho);
  }

  if (variante === "compacto") {
    const indice = TAMANHOS_DO_TEXTO.findIndex((tamanho) => tamanho.valor === atual);
    const proximo = TAMANHOS_DO_TEXTO[(indice + 1) % TAMANHOS_DO_TEXTO.length];
    return (
      <button
        type="button"
        onClick={() => escolher(proximo.valor)}
        aria-label={`Tamanho do texto: ${TAMANHOS_DO_TEXTO[indice].rotulo}. Trocar para ${proximo.rotulo}`}
        className="inline-flex h-11 min-w-11 items-center justify-center rounded-[12px] border-[1.5px] border-borda bg-cartao px-3 font-titulo font-bold"
      >
        Aa
      </button>
    );
  }

  return (
    <div role="radiogroup" aria-label="Tamanho do texto" className="grid grid-cols-3 gap-3">
      {TAMANHOS_DO_TEXTO.map((tamanho, posicao) => {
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
