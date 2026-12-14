"use client";

import { useEffect, useState } from "react";
import { useRepositorio } from "@/repositorio/ProvedorDoRepositorio";
import { BotaoLink } from "./Botao";

/**
 * "Você está sem conta" (prancha 11), embaixo da navbar de quem usa o Partiu sem conta. Só
 * aparece com um plano salvo neste navegador: sem plano, não há nada a perder. Ao criar a
 * conta e entrar, o plano sobe para ela (src/repositorio/migracao) e o aviso some, porque
 * com sessão a navbar não o mostra.
 */
export function AvisoSemConta() {
  const temPlanoNoNavegador = useTemPlanoNoNavegador();
  if (!temPlanoNoNavegador) return null;
  return (
    // Baixo de propósito: com ele, o Cronograma de uma semana cheia ainda cabe nos 960 px de altura.
    <aside aria-label="Você está sem conta" className="largura-da-pagina mt-3">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-cartao border border-borda bg-cartao px-5 py-3 sm:py-2 sm:pr-2">
        <p>Você está sem conta. O plano fica salvo só neste navegador.</p>
        <BotaoLink href="/criar-conta" variante="secundario" compacto>
          Criar conta para não perder
        </BotaoLink>
      </div>
    </aside>
  );
}

/** Se há viagem salva no navegador. Começa em false, para o aviso não piscar antes de ler. */
function useTemPlanoNoNavegador(): boolean {
  const repositorio = useRepositorio();
  const [temPlano, setTemPlano] = useState(false);

  useEffect(() => {
    let telaFechou = false;
    repositorio
      .planoAtivo()
      .then((plano) => {
        if (!telaFechou) setTemPlano(plano !== null);
      })
      // Sem conseguir ler o plano, a própria tela mostra o erro; o aviso só fica de fora.
      .catch(() => {});
    return () => {
      telaFechou = true;
    };
  }, [repositorio]);

  return temPlano;
}
