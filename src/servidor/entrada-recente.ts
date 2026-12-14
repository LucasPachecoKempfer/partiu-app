/**
 * Apagar a conta pede uma entrada recente (decidido pelo Lucas em 14/12/2026): uma sessão
 * esquecida aberta num computador emprestado, ou um token roubado, não basta para apagar tudo.
 * Sem regra de servidor, para dar para testar.
 */
export const MINUTOS_DA_ENTRADA_RECENTE = 10;

/**
 * A hora da entrada mais recente, em segundos desde 1970. Vem do `amr` do token do Supabase: um
 * item por forma de entrar (senha, link do e-mail, Google), cada um com a hora em que a pessoa
 * entrou. Renovar a sessão não muda essa hora, e o token é assinado: a pessoa não tem como forjar.
 */
export function horaDaUltimaEntrada(amr: unknown): number | null {
  if (!Array.isArray(amr)) return null;
  const horas = amr
    .map((item: unknown) => (item && typeof item === "object" && "timestamp" in item ? item.timestamp : null))
    .filter((hora): hora is number => typeof hora === "number");
  return horas.length ? Math.max(...horas) : null;
}

/** Sem a hora no token, vale como antiga: na dúvida, pede para entrar de novo. */
export function entrouHaPouco(amr: unknown, agora: Date): boolean {
  const hora = horaDaUltimaEntrada(amr);
  if (hora === null) return false;
  return agora.getTime() - hora * 1000 <= MINUTOS_DA_ENTRADA_RECENTE * 60 * 1000;
}
