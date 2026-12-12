/**
 * Testes de acesso entre usuários contra o Supabase local (políticas RLS reais, não simuladas).
 * Cada teste tenta ler ou mexer no plano de outra pessoa, e tem que falhar.
 *
 * Rodam com `npm run test:seguranca` depois de `npx supabase start`.
 * Sem as variáveis abaixo eles são pulados (por exemplo, no `npm test` comum).
 */
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const URL = process.env.SUPABASE_URL;
const PUBLICAVEL = process.env.SUPABASE_PUBLISHABLE_KEY;
const SECRETA = process.env.SUPABASE_SECRET_KEY; // só nos testes; o app nunca usa

const configurado = Boolean(URL && PUBLICAVEL && SECRETA);
const opcoes = { auth: { persistSession: false, autoRefreshToken: false } };

async function criarPessoa(admin: SupabaseClient) {
  const email = `teste-${randomUUID()}@exemplo.test`;
  const senha = `Senha-${randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true });
  if (error || !data.user) throw error ?? new Error("usuário não criado");
  const cliente = createClient(URL!, PUBLICAVEL!, opcoes);
  const login = await cliente.auth.signInWithPassword({ email, password: senha });
  if (login.error) throw login.error;
  return { id: data.user.id, cliente };
}

function novaViagem(extra: Record<string, unknown> = {}) {
  return {
    id: randomUUID(),
    nome_destino: "Rio de Janeiro",
    data_inicio: "2026-12-19",
    data_fim: "2027-01-03",
    ...extra,
  };
}

describe.skipIf(!configurado)("RLS: uma pessoa não alcança o plano de outra", () => {
  let admin: SupabaseClient;
  let ana: Awaited<ReturnType<typeof criarPessoa>>;
  let bia: Awaited<ReturnType<typeof criarPessoa>>;
  const viagemDaAna = novaViagem();
  const atividadeDaAna = { id: randomUUID(), viagem_id: viagemDaAna.id, titulo: "Pão de Açúcar", duracao: "turno_todo" };

  beforeAll(async () => {
    admin = createClient(URL!, SECRETA!, opcoes);
    ana = await criarPessoa(admin);
    bia = await criarPessoa(admin);
    const novaViagemDaAna = await ana.cliente.from("viagem").insert(viagemDaAna);
    expect(novaViagemDaAna.error).toBeNull();
    const novaAtividadeDaAna = await ana.cliente.from("atividade").insert(atividadeDaAna);
    expect(novaAtividadeDaAna.error).toBeNull();
  });

  afterAll(async () => {
    if (!admin) return;
    await Promise.all([ana, bia].filter(Boolean).map((pessoa) => admin.auth.admin.deleteUser(pessoa.id)));
  });

  it("a dona lê a própria viagem", async () => {
    const { data } = await ana.cliente.from("viagem").select("id").eq("id", viagemDaAna.id);
    expect(data).toHaveLength(1);
  });

  it("outra pessoa não lê a viagem nem as atividades (IDOR)", async () => {
    const viagensQueBiaVe = await bia.cliente.from("viagem").select("*").eq("id", viagemDaAna.id);
    const atividadesQueBiaVe = await bia.cliente.from("atividade").select("*").eq("viagem_id", viagemDaAna.id);
    expect(viagensQueBiaVe.data).toEqual([]);
    expect(atividadesQueBiaVe.data).toEqual([]);
  });

  it("outra pessoa não altera nem apaga", async () => {
    await bia.cliente.from("viagem").update({ nome_destino: "Invadido" }).eq("id", viagemDaAna.id);
    await bia.cliente.from("atividade").update({ titulo: "Invadido" }).eq("id", atividadeDaAna.id);
    await bia.cliente.from("viagem").delete().eq("id", viagemDaAna.id);

    const { data } = await ana.cliente.from("viagem").select("nome_destino").eq("id", viagemDaAna.id).single();
    expect(data?.nome_destino).toBe("Rio de Janeiro");
    const at = await ana.cliente.from("atividade").select("titulo").eq("id", atividadeDaAna.id).single();
    expect(at.data?.titulo).toBe("Pão de Açúcar");
  });

  it("outra pessoa não cria atividade na viagem alheia", async () => {
    const { error } = await bia.cliente
      .from("atividade")
      .insert({ id: randomUUID(), viagem_id: viagemDaAna.id, titulo: "Intrusa", duracao: "rapidinho" });
    expect(error).not.toBeNull();
  });

  it("ninguém cria viagem em nome de outra pessoa (escalada)", async () => {
    const { error } = await bia.cliente.from("viagem").insert(novaViagem({ dono_id: ana.id }));
    expect(error).not.toBeNull();
  });

  it("a dona não passa a viagem para outra pessoa", async () => {
    const { error } = await ana.cliente.from("viagem").update({ dono_id: bia.id }).eq("id", viagemDaAna.id);
    expect(error).not.toBeNull();
  });

  it("ninguém move a própria atividade para a viagem de outra pessoa", async () => {
    const viagemDaBia = novaViagem();
    await bia.cliente.from("viagem").insert(viagemDaBia);
    const idBia = randomUUID();
    await bia.cliente.from("atividade").insert({ id: idBia, viagem_id: viagemDaBia.id, titulo: "Minha", duracao: "rapidinho" });
    const { error } = await bia.cliente.from("atividade").update({ viagem_id: viagemDaAna.id }).eq("id", idBia);
    expect(error).not.toBeNull();
  });

  it("só uma viagem ativa por pessoa", async () => {
    const primeira = await ana.cliente.from("viagem").insert(novaViagem({ ativa: true }));
    expect(primeira.error).toBeNull();
    const segunda = await ana.cliente.from("viagem").insert(novaViagem({ ativa: true }));
    expect(segunda.error).not.toBeNull();
  });

  it("gostos só pela chave que o app conhece, não pelo rótulo da tela", async () => {
    const pelaChave = await ana.cliente.from("viagem").insert(novaViagem({ gostos: ["comer_bem", "praia"] }));
    expect(pelaChave.error).toBeNull();
    const peloRotulo = await ana.cliente.from("viagem").insert(novaViagem({ gostos: ["Comer bem"] }));
    expect(peloRotulo.error).not.toBeNull();
  });

  it("perfil de outra pessoa é invisível", async () => {
    const { data } = await bia.cliente.from("perfil").select("*").eq("id", ana.id);
    expect(data).toEqual([]);
  });

  it("registro_acesso não é lido nem gravado pelo app", async () => {
    const ler = await ana.cliente.from("registro_acesso").select("*");
    expect(ler.error).not.toBeNull();
    const gravar = await ana.cliente.from("registro_acesso").insert({ evento: "login_ok" });
    expect(gravar.error).not.toBeNull();
  });

  it("sem login não se lê nada", async () => {
    const anonimo = createClient(URL!, PUBLICAVEL!, opcoes);
    const { data, error } = await anonimo.from("viagem").select("*");
    expect(error !== null || (data ?? []).length === 0).toBe(true);
  });
});
