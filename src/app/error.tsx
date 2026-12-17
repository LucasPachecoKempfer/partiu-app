"use client"; // o Next exige: o error.tsx é um Error Boundary do React, que só roda no navegador

import { useEffect } from "react";
import { Assinatura } from "@/componentes/Assinatura";
import { Botao, BotaoLink } from "@/componentes/Botao";
import { BarraDeNavegacao } from "@/componentes/BarraDeNavegacao";

/**
 * Um erro inesperado ao montar a tela. Sem este arquivo, a página inteira some sem mensagem.
 * Fica na raiz do app/, então vale para todas as rotas. Ele toma o lugar da página inteira,
 * navbar incluída (cada página monta a sua), então a navbar volta aqui, sem aba marcada.
 * "Tentar de novo" monta a tela outra vez (retry); o plano salvo não é afetado pelo erro.
 */
export default function ErroNaTela({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error("Erro inesperado ao montar a tela", error);
  }, [error]);

  return (
    <>
      <BarraDeNavegacao />
      <main className="largura-da-pagina flex-1 pb-5 pt-6 sm:pt-[30px]">
        <section role="alert" className="mx-auto mt-16 max-w-md text-center">
          <h1 className="text-titulo-secao">Algo deu errado nesta tela</h1>
          <p className="mt-2 text-texto-suave">
            O seu plano continua salvo. Tente de novo ou volte para o Início.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Botao onClick={retry}>Tentar de novo</Botao>
            <BotaoLink href="/" variante="secundario">
              Voltar para o Início
            </BotaoLink>
          </div>
        </section>
      </main>
      <Assinatura className="largura-da-pagina pb-3" />
    </>
  );
}
