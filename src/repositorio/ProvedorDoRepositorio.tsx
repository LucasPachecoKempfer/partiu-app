"use client";

import { createContext, use, type ReactNode } from "react";
import { PerguntaQualPlano } from "@/componentes/PerguntaQualPlano";
import { PerguntaSeLevaPlano } from "@/componentes/PerguntaSeLevaPlano";
import { repositorioDoModo, type ModoDoPlano } from ".";
import type { Repositorio } from "./tipos";

const ContextoDoModo = createContext<ModoDoPlano>("navegador");

/**
 * Diz às telas onde o plano fica. O layout raiz escolhe pela sessão: com conta, o plano vem do
 * servidor; sem conta, do IndexedDB deste navegador. Entrar e sair renderizam o layout de novo,
 * e o modo troca junto.
 *
 * Com conta, a primeira leitura oferece levar para a conta o plano sem conta deste navegador. As
 * perguntas aparecem aqui: "Levar o plano?", com o e-mail da conta, e "Qual plano quer ver agora?",
 * quando a conta já tinha outra viagem ativa.
 */
export function ProvedorDoRepositorio({
  modo,
  emailDaConta = "",
  children,
}: {
  modo: ModoDoPlano;
  /** O e-mail de quem entrou, que a pergunta "Levar o plano?" mostra. */
  emailDaConta?: string;
  children: ReactNode;
}) {
  return (
    <ContextoDoModo value={modo}>
      {children}
      {modo === "conta" && (
        <>
          <PerguntaSeLevaPlano emailDaConta={emailDaConta} />
          <PerguntaQualPlano />
        </>
      )}
    </ContextoDoModo>
  );
}

export function useModoDoPlano(): ModoDoPlano {
  return use(ContextoDoModo);
}

/** O repositório que as telas usam: o mesmo jeito de ler e gravar nos dois modos. */
export function useRepositorio(): Repositorio {
  return repositorioDoModo(useModoDoPlano());
}
