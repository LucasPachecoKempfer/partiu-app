/**
 * Apagar a conta (supabase/migrations/20261213200000_apagar_a_conta.sql): a função passa por cima
 * das permissões, então o teste confere que ela só alcança quem está na sessão. A pessoa some do
 * Supabase Auth com o plano inteiro, a sessão para de valer, e o plano de outra pessoa fica intacto.
 */
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { entrouHaPouco, horaDaUltimaEntrada } from "@/servidor/entrada-recente";
import { apagarContas, configurado, criarAdmin, criarAnonimo, criarPessoa, type PessoaDeTeste } from "./apoio";

function novaViagem() {
  return { id: randomUUID(), nome_destino: "Rio de Janeiro", data_inicio: "2026-12-19", data_fim: "2027-01-03" };
}

describe.skipIf(!configurado)("apagar a conta", () => {
  let admin: SupabaseClient;
  let ana: PessoaDeTeste;
  let bia: PessoaDeTeste;
  const viagemDaAna = novaViagem();
  const viagemDaBia = novaViagem();

  beforeAll(async () => {
    admin = criarAdmin();
    [ana, bia] = await Promise.all([criarPessoa(admin), criarPessoa(admin)]);
    for (const [pessoa, viagem] of [[ana, viagemDaAna], [bia, viagemDaBia]] as const) {
      expect((await pessoa.cliente.from("viagem").insert(viagem)).error).toBeNull();
      const atividade = { id: randomUUID(), viagem_id: viagem.id, titulo: "Pão de Açúcar", duracao: "turno_todo" };
      expect((await pessoa.cliente.from("atividade").insert(atividade)).error).toBeNull();
    }
  });

  afterAll(() => apagarContas(admin, [ana, bia]));

  it("o token traz a hora da entrada, que renovar a sessão não muda: é o que pede a entrada recente", async () => {
    const antes = (await bia.cliente.auth.getClaims()).data?.claims.amr;
    expect(entrouHaPouco(antes, new Date())).toBe(true);
    expect((await bia.cliente.auth.refreshSession()).error).toBeNull();
    const depois = (await bia.cliente.auth.getClaims()).data?.claims.amr;
    expect(horaDaUltimaEntrada(depois)).toBe(horaDaUltimaEntrada(antes));
  });

  it("quem não entrou não consegue chamar a função", async () => {
    const { error } = await criarAnonimo().rpc("apagar_minha_conta");
    expect(error?.code).toBe("42501");
  });

  it("a função não aceita dizer de quem é a conta", async () => {
    // Sem argumentos: não há como pedir para apagar outra pessoa.
    const { error } = await bia.cliente.rpc("apagar_minha_conta", { usuario_id: ana.id });
    expect(error).not.toBeNull();
    expect((await admin.auth.admin.getUserById(ana.id)).data.user).not.toBeNull();
  });

  it("apaga a pessoa da sessão com o plano dela, e só ela", async () => {
    expect((await ana.cliente.rpc("apagar_minha_conta")).error).toBeNull();

    expect((await admin.auth.admin.getUserById(ana.id)).data.user).toBeNull();
    const sobrouDaAna = await Promise.all([
      admin.from("perfil").select("id").eq("id", ana.id),
      admin.from("viagem").select("id").eq("dono_id", ana.id),
      admin.from("atividade").select("id").eq("viagem_id", viagemDaAna.id),
    ]);
    for (const { data } of sobrouDaAna) expect(data).toEqual([]);

    // A Bia continua com tudo.
    expect((await admin.auth.admin.getUserById(bia.id)).data.user).not.toBeNull();
    const { data: atividadesDaBia } = await bia.cliente.from("atividade").select("id").eq("viagem_id", viagemDaBia.id);
    expect(atividadesDaBia).toHaveLength(1);
  });

  it("depois de apagada, a sessão não renova mais", async () => {
    expect((await ana.cliente.auth.refreshSession()).error).not.toBeNull();
  });
});
