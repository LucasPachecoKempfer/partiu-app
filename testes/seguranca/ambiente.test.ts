/**
 * Os testes de segurança se pulam sozinhos quando falta o Supabase ou o Redis locais, o que é
 * prático no computador. No CI, um pulo em silêncio deixaria o check verde sem testar nada (por
 * exemplo, se o passo que exporta as chaves do Supabase parar de funcionar). Lá, este teste falha.
 */
import { describe, expect, it } from "vitest";
import { configurado, redisConfigurado } from "./apoio";

describe.runIf(process.env.CI)("ambiente dos testes de segurança no CI", () => {
  it("tem as chaves do Supabase local (SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY e SUPABASE_SECRET_KEY)", () => {
    expect(configurado).toBe(true);
  });

  it("tem o Redis local (UPSTASH_REDIS_REST_URL e UPSTASH_REDIS_REST_TOKEN)", () => {
    expect(redisConfigurado).toBe(true);
  });
});
