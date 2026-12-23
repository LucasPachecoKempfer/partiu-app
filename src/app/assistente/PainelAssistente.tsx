"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Botao } from "@/componentes/Botao";
import { Icone } from "@/componentes/Icone";
import { AVISO_DA_IA, CampoDoAssistente, FioDaConversa, type PropsDoFio } from "./ConversaDoAssistente";

/**
 * O Assistente do Início (prancha 03), por regras: a conversa anda pelos botões, e o texto
 * livre entende pedidos simples ("museu na segunda à tarde") e, com conta, pede ajuda a uma IA
 * gratuita com o que as palavras-chave não entendem. Só sugere: nada entra no
 * cronograma antes de um toque em Adicionar, Trocar, Mover ou "Sim, deixa livre".
 * É o maior bloco da tela: no desktop, cresce até o fim da janela (o pai é flex em coluna). A base
 * de 0px, e não 0%, faz a conversa longa rolar dentro do painel em vez de esticar a página.
 * O botão ao lado de "Nova conversa" abre a mesma conversa na tela do Assistente (/assistente).
 * `noRodape` vai embaixo do campo, à direita (o "Pedir ideias à sua IA").
 */
export function PainelAssistente({ noRodape, ...props }: PropsDoFio & { noRodape?: ReactNode }) {
  const { conversa } = props;
  return (
    <section
      id="assistente"
      aria-labelledby="titulo-do-assistente"
      className="flex min-h-[440px] flex-col overflow-hidden rounded-[28px] border border-borda bg-cartao lg:min-h-[360px] lg:flex-[1_1_0px]"
    >
      {/*
        No celular, os vãos encolhem para o título e os dois botões caberem numa linha em 390 px.
        Onde mesmo assim não cabem (celular abaixo de 390 px, texto maior pelo botão Aa ou a lateral
        estreita de 1024 a 1279 px), os botões descem para a linha de baixo em vez de serem cortados
        pelo cartão.
      */}
      <header className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-borda py-3.5 pl-5 pr-1 sm:gap-x-4 sm:pl-[26px] sm:pr-4">
        <h2 id="titulo-do-assistente" className="flex items-center gap-2 text-titulo-cartao sm:gap-3">
          <Icone nome="brilho" tamanho={22} className="text-mar" />
          Assistente
        </h2>
        <div className="ml-auto flex items-center sm:gap-1">
          <Botao variante="texto" compacto onClick={conversa.novaConversa} disabled={conversa.ocupado}>
            Nova conversa
          </Botao>
          <Link
            href="/assistente"
            aria-label="Abrir o assistente em tela cheia"
            title="Abrir em tela cheia"
            className="grid size-11 place-items-center rounded-full text-mar transition hover:bg-mar-claro"
          >
            <Icone nome="expandir" />
          </Link>
        </div>
      </header>

      <FioDaConversa {...props} className="relative max-h-[560px] min-h-0 flex-1 px-5 py-5 sm:px-[26px] lg:max-h-none" />

      <footer className="border-t border-borda px-5 pb-5 pt-3.5 sm:px-[18px] sm:pb-[18px]">
        <CampoDoAssistente conversa={conversa} />
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-menor">
          <p className="text-texto-suave">{conversa.iaLigada && AVISO_DA_IA}</p>
          {noRodape}
        </div>
      </footer>
    </section>
  );
}
