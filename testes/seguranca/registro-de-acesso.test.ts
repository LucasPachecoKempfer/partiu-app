/**
 * Registro de acesso (supabase/migrations/20261213180000_registro_de_acesso.sql) contra o Supabase local.
 * O servidor grava sem a chave secreta, então as regras do banco é que seguram: quem não entrou
 * grava sem dono, quem entrou grava só com o próprio id e lê só as próprias linhas, para o
 * "Baixar meus dados" (20261214180000_registro_de_acesso_da_pessoa.sql), e ninguém altera nem apaga.
 */
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { lerDadosDaConta } from "@/servidor/dados-da-conta";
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

  it("quem entrou lê só as próprias linhas, e só o evento, o IP, o navegador e a hora", async () => {
    await bia.cliente.from("registro_acesso").insert(evento({ evento: "saida", usuario_id: bia.id }));

    // Já há a linha sem dono do "cadastro" e a da Bia: a Ana não vê nenhuma das duas.
    const { data, error } = await ana.cliente.from("registro_acesso").select("evento, ip, agente, criado_em");
    expect(error).toBeNull();
    expect(data?.map((linha) => linha.evento)).toEqual(["login_ok"]);
    expect(data?.[0]).toMatchObject({ ip: "203.0.113.7", agente: AGENTE });
  });

  it("o arquivo de Baixar meus dados leva as linhas da pessoa, e só elas", async () => {
    const { registro_de_acesso } = await lerDadosDaConta(ana.cliente);
    expect(registro_de_acesso).toEqual([
      { evento: "login_ok", ip: "203.0.113.7", agente: AGENTE, criado_em: expect.any(String) },
    ]);
  });

  it("o dono e o número da linha ficam de fora do que dá para ler", async () => {
    const dono = await ana.cliente.from("registro_acesso").select("usuario_id");
    expect(dono.error?.code).toBe("42501");
    const numero = await ana.cliente.from("registro_acesso").select("id");
    expect(numero.error?.code).toBe("42501");
  });

  it("quem não entrou não lê nada", async () => {
    const { error } = await criarAnonimo().from("registro_acesso").select("evento");
    expect(error?.code).toBe("42501");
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
