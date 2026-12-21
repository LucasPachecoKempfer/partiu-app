"use client"; // o Next exige: o global-error é um Error Boundary do React, que só roda no navegador

import { useEffect } from "react";
import { Assinatura } from "@/componentes/Assinatura";
import { Botao, BotaoAncora } from "@/componentes/Botao";
import { Logo } from "@/componentes/Logo";
import { CLASSES_DO_BODY, CLASSES_DO_HTML } from "./fontes";
import "./globals.css";

/**
 * Um erro no layout raiz, que o error.tsx não pega, porque ele fica dentro do layout. Sem este
 * arquivo, aparece a tela de erro genérica do Next, em inglês e sem o visual do site. Ele toma o
 * lugar do layout inteiro, então desenha o próprio <html> e <body>, com as fontes e o CSS do site,
 * e evita tudo o que pode ter quebrado: não tem navbar nem botão Aa (o texto fica no tamanho
 * padrão), e não abre o plano.
 *
 * "Tentar de novo" recarrega a página em vez de usar o `retry` do Next. O `retry` busca de novo o
 * conteúdo do servidor, mas continua com o JavaScript que já estava na aba. O recarregamento traz
 * tudo do zero, o que também resolve a aba aberta antes de uma versão nova do site, que pede
 * arquivos que não existem mais.
 *
 * O texto não fala do plano, como o error.tsx, porque esta página também aparece em Entrar.
 */
export default function ErroNoSite({ error }: { error: unknown }) {
  useEffect(() => {
    console.error("Erro inesperado no site", error);
  }, [error]);

  // O erro que vem do servidor chega sem detalhes; o código acha a linha certa no log da Vercel.
  // Só aqui ele aparece: um erro no layout raiz quase sempre vem do servidor (a sessão, a conta).
  const codigo = error instanceof Error && "digest" in error ? String(error.digest) : null;

  return (
    <html lang="pt-BR" className={CLASSES_DO_HTML}>
      <body className={CLASSES_DO_BODY}>
        {/* `metadata` não vale num componente de cliente; o React leva o <title> para o <head>. */}
        <title>Algo deu errado · Partiu</title>
        <main className="largura-da-pagina flex-1 pb-5 pt-6 sm:pt-[30px]">
          <Logo tamanho={36} />
          <section role="alert" className="mx-auto mt-16 max-w-md text-center">
            <h1 className="text-titulo-secao">Algo deu errado</h1>
            <p className="mt-2 text-texto-suave">
              O que você já salvou não foi afetado por este erro. Tente de novo ou volte para o Início.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Botao onClick={() => window.location.reload()}>Tentar de novo</Botao>
              {/* Um <a> comum, e não o Link do Next: recarrega a página inteira, com o layout do zero. */}
              <BotaoAncora href="/" variante="secundario">
                Voltar para o Início
              </BotaoAncora>
            </div>
            {codigo && <p className="mt-6 text-menor text-texto-suave">Código do erro: {codigo}</p>}
          </section>
        </main>
        <Assinatura className="largura-da-pagina pb-3" />
      </body>
    </html>
  );
}
