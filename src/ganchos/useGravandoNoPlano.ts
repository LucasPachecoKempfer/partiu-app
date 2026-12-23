"use client";

import { useSyncExternalStore } from "react";
import { assinarGravacoes, haGravacaoEmAndamento } from "@/repositorio/gravacoes-em-andamento";

/** Se alguma gravação do plano ainda não voltou. No servidor, nunca: a página chega sem gravar nada. */
export function useGravandoNoPlano(): boolean {
  return useSyncExternalStore(assinarGravacoes, haGravacaoEmAndamento, () => false);
}
