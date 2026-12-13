/**
 * Sessão e CAPTCHA do Supabase Auth local (supabase/config.jsonc), conferidos de fora, como um
 * atacante faria: o que os docs prometem tem que valer no Auth de verdade.
 */
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { apagarContas, configurado, criarAdmin, criarAnonimo, entrar, type Conta } from "./apoio";

describe.skipIf(!configurado)("sessão e CAPTCHA", () => {
  let admin: SupabaseClient;
  let conta: Conta;
  const email = `teste-${randomUUID()}@exemplo.test`;
  const senha = `Senha-${randomUUID()}`;

  beforeAll(async () => {
    admin = criarAdmin();
    const { data, error } = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true });
    if (error || !data.user) throw error ?? new Error("usuário não criado");
    conta = { id: data.user.id };
  });

  afterAll(() => apagarContas(admin, [conta]));

  it("sem o token do CAPTCHA, o Supabase recusa entrar, criar conta, pedir nova senha e reenviar o link", async () => {
    const anonimo = criarAnonimo();
    const tentativas = [
      anonimo.auth.signInWithPassword({ email, password: senha }),
      anonimo.auth.signUp({ email: `teste-${randomUUID()}@exemplo.test`, password: senha }),
      anonimo.auth.resetPasswordForEmail(email),
      anonimo.auth.resend({ type: "signup", email }),
    ];
    for (const { error } of await Promise.all(tentativas)) expect(error?.code).toBe("captcha_failed");
  });

  it("trocar a senha encerra a sessão aberta em outro aparelho", async () => {
    const noComputador = await entrar(email, senha);
    const noCelular = await entrar(email, senha);

    const troca = await noComputador.auth.updateUser({ password: `Nova-${randomUUID()}` });
    expect(troca.error).toBeNull();

    // O celular não consegue mais renovar a sessão: no máximo até o token de acesso vencer (1 hora).
    const renovacao = await noCelular.auth.refreshSession();
    expect(renovacao.error).not.toBeNull();
    // Quem trocou continua dentro.
    expect((await noComputador.auth.refreshSession()).error).toBeNull();
  });
});
