"use client";

import { createContext, use, type ReactNode } from "react";
import { AvisoSalvando } from "@/componentes/AvisoSalvando";
import { PerguntaQualPlano } from "@/componentes/PerguntaQualPlano";
import { PerguntaSeLevaPlano } from "@/componentes/PerguntaSeLevaPlano";
import { repositorioDoModo, type ModoDoPlano } from ".";
import type { Repositorio } from "./tipos";

/** O modo e, com conta, de quem é: o repositório da conta guarda o plano de uma pessoa só. */
type Contexto = { modo: ModoDoPlano; contaId: string };

const ContextoDoModo = createContext<Contexto>({ modo: "navegador", contaId: "" });

/**
 * Diz às telas onde o plano fica. O layout raiz escolhe pela sessão: com conta, o plano vem do
 * servidor; sem conta, do IndexedDB deste navegador. Entrar e sair renderizam o layout de novo,
 * e o modo troca junto.
 *
 * Com conta, a primeira leitura oferece levar para a conta o plano sem conta deste navegador. As
 * perguntas aparecem aqui: "Levar o plano?", com o e-mail da conta, e "Qual plano quer ver agora?",
 * quando a conta já tinha outra viagem ativa.
 *
 * Nos dois modos, mostra também o aviso "Salvando…", que vale para todas as telas.
 */
export function ProvedorDoRepositorio({
  modo,
  contaId = "",
  emailDaConta = "",
  children,
}: {
  modo: ModoDoPlano;
  /** A id de quem entrou: outra pessoa entrando na mesma aba ganha outro repositório, sem o plano guardado da anterior. */
  contaId?: string;
  /** O e-mail de quem entrou, que a pergunta "Levar o plano?" mostra. */
  emailDaConta?: string;
  children: ReactNode;
}) {
  return (
    <ContextoDoModo value={{ modo, contaId }}>
      {children}
      <AvisoSalvando />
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
  return use(ContextoDoModo).modo;
}

/** O repositório que as telas usam: o mesmo jeito de ler e gravar nos dois modos. */
export function useRepositorio(): Repositorio {
  const { modo, contaId } = use(ContextoDoModo);
  return repositorioDoModo(modo, contaId);
}
