/**
 * "Baixar meus dados" (src/servidor/dados-da-conta.ts) contra o Supabase local: quem entra com o
 * Google não escreve o nome em Criar conta, então o nome e a foto vêm do que o Google mandou ao
 * Supabase Auth, e o arquivo precisa levar isso também.
 *
 * Roda com `npm run test:seguranca` depois de `npx supabase start`; sem o Supabase, é pulado.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { lerDadosDaConta } from "@/servidor/dados-da-conta";
import { apagarContas, configurado, criarAdmin, criarPessoa, type PessoaDeTeste } from "./apoio";

/** O que o Google manda ao Supabase Auth, como fica em user_metadata. */
const DO_GOOGLE = { full_name: "Beatriz Souza", avatar_url: "https://exemplo.test/foto.jpg" };

describe.skipIf(!configurado)("Baixar meus dados de quem entra com o Google", () => {
  let admin: SupabaseClient;
  let bia: PessoaDeTeste;

  beforeAll(async () => {
    admin = criarAdmin();
    bia = await criarPessoa(admin);
    const { error } = await admin.auth.admin.updateUserById(bia.id, { user_metadata: DO_GOOGLE });
    if (error) throw error;
  });

  afterAll(() => apagarContas(admin, [bia]));

  it("o nome vem do Google quando não há nome do cadastro, e o arquivo leva o que o Google mandou", async () => {
    const { conta } = await lerDadosDaConta(bia.cliente);
    expect(conta.nome).toBe("Beatriz Souza");
    expect(conta.dados_do_cadastro).toMatchObject(DO_GOOGLE);
    expect(conta.formas_de_entrar).toEqual(["email"]);
  });
});
