"use client"; // o Next exige: o error.tsx é um Error Boundary do React, que só roda no navegador

import { useEffect } from "react";
import { Botao } from "@/componentes/Botao";
import { TituloDaConta } from "./pecas";

/**
 * Um erro nas telas de conta, quase sempre a internet que caiu no meio do pedido: a ação de
 * servidor rejeita, e o formulário não tem como mostrar a mensagem dele. Sem este arquivo, valia
 * o erro do planejador (src/app/error.tsx), que fala do plano salvo, sem sentido em Entrar.
 * Fica dentro do cartão de conta, e "Tentar de novo" monta o formulário outra vez.
 */
export default function ErroNaConta({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error("Erro inesperado numa tela de conta", error);
  }, [error]);

  return (
    <section role="alert" className="grid gap-5">
      <TituloDaConta
        titulo="Não deu para continuar"
        subtitulo="O pedido não chegou ao Partiu. Confira a internet e tente de novo."
      />
      <Botao onClick={retry} className="w-full">
        Tentar de novo
      </Botao>
    </section>
  );
}
