import "server-only";
import { cookies } from "next/headers";

/**
 * Apagar a conta pede uma entrada recente (decidido pelo Lucas em 14/12/2026). Quem entrou faz
 * tempo sai, entra de novo e volta para Perfil e conta, sem precisar achar a página outra vez.
 * O caminho de volta fica num cookie, e não no endereço de Entrar: a entrada com o Google passa
 * pelo Google e pelo Supabase, que só aceitam voltar para os endereços da lista deles. O cookie
 * só diz "sim": não há endereço nele para um link malicioso trocar (redirecionamento aberto).
 */
const COOKIE_VOLTAR_PARA_A_CONTA = "partiu-voltar-para-a-conta";

/** Tempo para entrar de novo; depois disso, entrar abre o Início, como sempre. */
const PRAZO_PARA_ENTRAR_EM_SEGUNDOS = 15 * 60;

export async function lembrarDeVoltarParaAConta(): Promise<void> {
  (await cookies()).set(COOKIE_VOLTAR_PARA_A_CONTA, "sim", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: PRAZO_PARA_ENTRAR_EM_SEGUNDOS,
  });
}

/** Para onde vai quem acabou de entrar: Perfil e conta, se saiu para entrar de novo; senão, o Início. */
export async function destinoDepoisDeEntrar(): Promise<"/" | "/conta"> {
  const loja = await cookies();
  if (loja.get(COOKIE_VOLTAR_PARA_A_CONTA)?.value !== "sim") return "/";
  loja.delete(COOKIE_VOLTAR_PARA_A_CONTA);
  return "/conta";
}
