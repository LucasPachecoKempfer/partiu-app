import "server-only";
import { cookies } from "next/headers";
import { COOKIE_SEM_CONTA, DURACAO_DA_ESCOLHA_EM_SEGUNDOS } from "./escolha-de-entrada";

/** "Usar sem conta": o planejador abre direto das próximas vezes, sem passar por Entrar. */
export async function lembrarUsoSemConta(): Promise<void> {
  (await cookies()).set(COOKIE_SEM_CONTA, "sim", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DURACAO_DA_ESCOLHA_EM_SEGUNDOS,
  });
}

/**
 * Quem entra na conta deixa de usar o Partiu sem conta neste navegador. Sem isso, quando a sessão
 * acabasse sozinha (uma troca de senha em outro aparelho, por exemplo), o planejador abriria no
 * modo sem conta, com o plano vazio do navegador, e o plano da conta pareceria perdido.
 */
export async function esquecerUsoSemConta(): Promise<void> {
  (await cookies()).delete(COOKIE_SEM_CONTA);
}
