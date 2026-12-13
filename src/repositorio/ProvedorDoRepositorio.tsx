"use client";

import { createContext, use, type ReactNode } from "react";
import { PerguntaQualPlano } from "@/componentes/PerguntaQualPlano";
import { repositorioDoModo, type ModoDoPlano } from ".";
import type { Repositorio } from "./tipos";

const ContextoDoModo = createContext<ModoDoPlano>("navegador");

/**
 * Diz às telas onde o plano fica. O layout raiz escolhe pela sessão: com conta, o plano vem do
 * servidor; sem conta, do IndexedDB deste navegador. Entrar e sair renderizam o layout de novo,
 * e o modo troca junto.
 *
 * Com conta, a primeira leitura leva para a conta o plano sem conta deste navegador, e a pergunta
 * "Qual plano quer ver agora?" aparece aqui quando a conta já tinha outra viagem ativa.
 */
export function ProvedorDoRepositorio({ modo, children }: { modo: ModoDoPlano; children: ReactNode }) {
  return (
    <ContextoDoModo value={modo}>
      {children}
      {modo === "conta" && <PerguntaQualPlano />}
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
