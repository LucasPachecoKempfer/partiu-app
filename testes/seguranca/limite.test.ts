/**
 * Limite de pedidos contra o Redis local do docker compose (ou o Upstash, se apontado).
 * Pulado sem UPSTASH_REDIS_REST_URL.
 */
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";

const configurado = Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);

type ModuloDoLimite = typeof import("@/servidor/seguranca/limite");

describe.skipIf(!configurado)("limite de pedidos", () => {
  let limite: ModuloDoLimite;

  beforeAll(async () => {
    process.env.SUPABASE_URL ??= "http://127.0.0.1:54321";
    process.env.SUPABASE_PUBLISHABLE_KEY ??= "chave-publicavel-de-teste";
    process.env.SITE_URL ??= "http://localhost:3000";
    limite = await import("@/servidor/seguranca/limite");
  });

  /** Gasta as 10 tentativas de login de um IP inventado e devolve o IP. */
  async function ipNoLimite(): Promise<string> {
    const ip = `teste-${randomUUID()}`;
    for (let tentativa = 0; tentativa < 10; tentativa++) await limite.exigirDentroDoLimite("login", ip);
    return ip;
  }

  /** A recusa (LimiteExcedido) da próxima tentativa desse IP. */
  async function recusa(ip: string) {
    const erro = await limite.exigirDentroDoLimite("login", ip).catch((recusado: unknown) => recusado);
    expect(erro).toBeInstanceOf(limite.LimiteExcedido);
    return erro as InstanceType<ModuloDoLimite["LimiteExcedido"]>;
  }

  it("bloqueia a 11ª tentativa de login do mesmo IP em 5 minutos", async () => {
    const ip = await ipNoLimite();
    await recusa(ip);

    // Outro IP não é afetado.
    await expect(limite.exigirDentroDoLimite("login", `outro-${randomUUID()}`)).resolves.toBeUndefined();
  });

  it("só a primeira recusa da janela vai para o registro de acesso: quem insiste não enche a tabela", async () => {
    const ip = await ipNoLimite();
    expect((await recusa(ip)).primeiraRecusaDaJanela).toBe(true);
    expect((await recusa(ip)).primeiraRecusaDaJanela).toBe(false);
    expect((await recusa(ip)).primeiraRecusaDaJanela).toBe(false);
  });
});
