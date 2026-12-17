"use client";

import { useModoDoPlano } from "@/repositorio/ProvedorDoRepositorio";
import { entenderPedidoLivre } from "@/servidor/acoes/assistente";
import { filtroOuMotivo } from "./perguntar-a-ia";
import type { PerguntarAIa } from "./useConversa";

/** O pedido livre que as palavras-chave não entenderam, pela ação protegida do servidor. */
const perguntarAIaNoServidor: PerguntarAIa = async (frase) => filtroOuMotivo(await entenderPedidoLivre({ frase }));

/**
 * A IA dos pedidos livres, ou null quando ela não vale: sem a chave no servidor (`iaNoServidor`,
 * que a página lê sem mandar a chave) ou sem conta, porque o limite é por pessoa.
 */
export function usePerguntarAIa(iaNoServidor: boolean): PerguntarAIa | null {
  const modo = useModoDoPlano();
  return iaNoServidor && modo === "conta" ? perguntarAIaNoServidor : null;
}
