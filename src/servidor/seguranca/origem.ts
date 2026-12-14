import "server-only";
import { headers } from "next/headers";
import { ambiente } from "../ambiente";
import { OrigemRecusada } from "./descrever-erro";

/**
 * Proteção contra CSRF, em camadas:
 * 1. Ações de servidor só aceitam POST e o Next.js já compara Origin com Host.
 * 2. Os cookies de sessão do Supabase são SameSite=Lax.
 * 3. Esta checagem confere a origem contra o domínio configurado (SITE_URL), para não depender
 *    só do cabeçalho Host, que um proxy mal configurado pode repassar.
 * Nada muda dados por GET.
 */
export async function exigirMesmaOrigem(): Promise<void> {
  const cabecalhos = await headers();
  const origem = cabecalhos.get("origin");
  const esperado = new URL(ambiente().SITE_URL).origin;
  if (origem !== esperado) throw new OrigemRecusada(origem);
}
