"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

/**
 * O texto do botão de sair, que vira "Saindo…" enquanto o servidor encerra a sessão. Fica dentro
 * do botão de um <form action={sair}>: sair vai ao servidor e depois leva para Entrar, e com a
 * internet lenta, sem esse texto, nada muda na tela até lá.
 */
export function TextoDoSair({ children }: { children: ReactNode }) {
  const { pending } = useFormStatus();
  return pending ? "Saindo…" : children;
}
