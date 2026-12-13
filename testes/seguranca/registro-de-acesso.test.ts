/**
 * Registro de acesso (supabase/migrations/20261213180000_registro_de_acesso.sql) contra o Supabase local.
 * O servidor grava sem a chave secreta, então as regras do banco é que seguram: só inserir, quem
 * não entrou grava sem dono, quem entrou grava só com o próprio id, e ninguém lê, altera nem apaga.
 */
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { apagarContas, configurado, criarAdmin, criarAnonimo, criarPessoa, type PessoaDeTeste } from "./apoio";

/** Marca as linhas deste arquivo, para conferir e apagar só elas no fim. */
const AGENTE = `teste-registro-${randomUUID()}`;

function evento(extra: Record<string, unknown> = {}) {
  return { evento: "login_falhou", ip: "203.0.113.7", agente: AGENTE, ...extra };
}

describe.skipIf(!configurado)("registro de acesso", () => {
  let admin: SupabaseClient;
  let ana: PessoaDeTeste;
  let bia: PessoaDeTeste;

  beforeAll(async () => {
    admin = criarAdmin();
    ana = await criarPessoa(admin);
    bia = await criarPessoa(admin);
  });

  afterAll(async () => {
    await admin?.from("registro_acesso").delete().eq("agente", AGENTE);
    await apagarContas(admin, [ana, bia]);
  });

  async function linhasGravadas() {
    const { data, error } = await admin.from("registro_acesso").select("usuario_id, evento").eq("agente", AGENTE);
    expect(error).toBeNull();
    return data ?? [];
  }

  it("quem não entrou grava um evento sem dono", async () => {
    const { error } = await criarAnonimo().from("registro_acesso").insert(evento({ evento: "cadastro" }));
    expect(error).toBeNull();
    expect(await linhasGravadas()).toContainEqual({ usuario_id: null, evento: "cadastro" });
  });

  it("quem não entrou não grava em nome de alguém", async () => {
    const { error } = await criarAnonimo().from("registro_acesso").insert(evento({ usuario_id: ana.id }));
    expect(error?.code).toBe("42501");
  });

  it("quem entrou grava com o próprio id", async () => {
    const { error } = await ana.cliente.from("registro_acesso").insert(evento({ evento: "login_ok", usuario_id: ana.id }));
    expect(error).toBeNull();
    expect(await linhasGravadas()).toContainEqual({ usuario_id: ana.id, evento: "login_ok" });
  });

  it("quem entrou não grava em nome de outra pessoa, nem sem dono", async () => {
    const emNomeDaBia = await ana.cliente.from("registro_acesso").insert(evento({ usuario_id: bia.id }));
    expect(emNomeDaBia.error?.code).toBe("42501");
    const semDono = await ana.cliente.from("registro_acesso").insert(evento());
    expect(semDono.error?.code).toBe("42501");
  });

  it("ninguém lê o registro pelo app, nem as próprias linhas", async () => {
    const pelaAna = await ana.cliente.from("registro_acesso").select("*");
    expect(pelaAna.error?.code).toBe("42501");
    const semConta = await criarAnonimo().from("registro_acesso").select("*");
    expect(semConta.error?.code).toBe("42501");
  });

  it("ninguém altera nem apaga uma linha pelo app", async () => {
    const alterar = await ana.cliente.from("registro_acesso").update({ evento: "saida" }).eq("agente", AGENTE);
    expect(alterar.error?.code).toBe("42501");
    const apagar = await ana.cliente.from("registro_acesso").delete().eq("agente", AGENTE);
    expect(apagar.error?.code).toBe("42501");
    expect(await linhasGravadas()).toContainEqual({ usuario_id: ana.id, evento: "login_ok" });
  });

  it("a data e o número da linha são do banco: quem grava não escolhe", async () => {
    const dataInventada = await criarAnonimo()
      .from("registro_acesso")
      .insert(evento({ criado_em: "2020-01-01T00:00:00Z" }));
    expect(dataInventada.error?.code).toBe("42501");
    // O id é "generated always": antes mesmo da permissão, o Postgres recusa um número escolhido.
    const numeroInventado = await criarAnonimo().from("registro_acesso").insert(evento({ id: 1 }));
    expect(numeroInventado.error?.code).toBe("428C9");
  });

  it("só os eventos conhecidos", async () => {
    const { error } = await criarAnonimo().from("registro_acesso").insert(evento({ evento: "apagou_tudo" }));
    expect(error?.code).toBe("23514");
  });
});
