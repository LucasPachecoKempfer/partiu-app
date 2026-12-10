/**
 * Limite de pedidos contra o Redis local do docker compose (ou o Upstash, se apontado).
 * Pulado sem UPSTASH_REDIS_REST_URL.
 */
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";

const configurado = Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);

describe.skipIf(!configurado)("limite de pedidos", () => {
  it("bloqueia a 11ª tentativa de login do mesmo IP em 5 minutos", async () => {
    process.env.SUPABASE_URL ??= "http://127.0.0.1:54321";
    process.env.SUPABASE_PUBLISHABLE_KEY ??= "chave-publicavel-de-teste";
    process.env.SITE_URL ??= "http://localhost:3000";
    const { exigirDentroDoLimite, LimiteExcedido } = await import("@/servidor/seguranca/limite");

    const ip = `teste-${randomUUID()}`;
    for (let tentativa = 0; tentativa < 10; tentativa++) await exigirDentroDoLimite("login", ip);
    await expect(exigirDentroDoLimite("login", ip)).rejects.toBeInstanceOf(LimiteExcedido);

    // Outro IP não é afetado.
    await expect(exigirDentroDoLimite("login", `outro-${randomUUID()}`)).resolves.toBeUndefined();
  });
});
