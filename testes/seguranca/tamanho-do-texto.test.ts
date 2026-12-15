/**
 * O tamanho do texto com conta, contra o Supabase local: a ação salvarTamanhoDoTexto (o botão Aa) e
 * a leitura do layout (tamanhoDoTextoDaConta) são as de produção. O teste só controla a origem do
 * pedido, quem está na sessão e o limite de pedidos, como em acoes-do-plano.test.ts.
 *
 * A Bia troca o tamanho dela; a Ana, que nunca entra, confere que o perfil dela não muda.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { salvarTamanhoDoTexto } from "@/servidor/acoes/minha-conta";
import { tamanhoDoTextoDaConta } from "@/servidor/tamanho-do-texto-da-conta";
import {
  apagarContas,
  configurado,
  criarAdmin,
  criarAnonimo,
  criarContaSemEntrar,
  criarPessoa,
  type Conta,
  type PessoaDeTeste,
} from "./apoio";

process.env.SITE_URL ??= "http://localhost:3000";
const ORIGEM_DO_SITE = new URL(process.env.SITE_URL).origin;

const pedido = vi.hoisted(() => ({ origem: "", cliente: undefined as SupabaseClient | undefined }));

vi.mock("next/headers", () => ({ headers: async () => new Headers({ origin: pedido.origem }) }));
vi.mock("@/servidor/supabase", () => ({ clienteSupabase: async () => pedido.cliente }));
vi.mock("@/servidor/seguranca/registro-de-acesso", () => ({
  exigirDentroDoLimiteComRegistro: async () => {},
  registrarAcesso: async () => {},
}));

describe.skipIf(!configurado)("o tamanho do texto na conta", () => {
  let admin: SupabaseClient;
  let ana: Conta;
  let bia: PessoaDeTeste;

  /** O tamanho guardado no perfil, visto por cima da RLS. */
  async function tamanhoNoPerfil(conta: Conta) {
    const { data, error } = await admin.from("perfil").select("tamanho_texto").eq("id", conta.id).single();
    expect(error).toBeNull();
    return data?.tamanho_texto;
  }

  beforeAll(async () => {
    admin = criarAdmin();
    [ana, bia] = await Promise.all([criarContaSemEntrar(admin), criarPessoa(admin)]);
  });

  afterAll(() => apagarContas(admin, [ana, bia]));

  beforeEach(() => {
    pedido.origem = ORIGEM_DO_SITE;
    pedido.cliente = bia.cliente;
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("uma conta nova começa no tamanho padrão", async () => {
    await expect(tamanhoDoTextoDaConta()).resolves.toBe("100");
  });

  it("o Aa grava no perfil de quem está na sessão, e a página seguinte lê de volta", async () => {
    await expect(salvarTamanhoDoTexto("130")).resolves.toEqual({ ok: true, dados: undefined });
    expect(await tamanhoNoPerfil(bia)).toBe(130);
    await expect(tamanhoDoTextoDaConta()).resolves.toBe("130");
    expect(await tamanhoNoPerfil(ana)).toBe(100);
  });

  it("um tamanho fora da lista, ou com a conta de outra pessoa junto, é recusado pelo Zod", async () => {
    await expect(salvarTamanhoDoTexto("150")).resolves.toEqual({ ok: false, erro: "Dados inválidos." });
    await expect(salvarTamanhoDoTexto({ tamanho: "115", id: ana.id })).resolves.toEqual({
      ok: false,
      erro: "Dados inválidos.",
    });
    expect(await tamanhoNoPerfil(ana)).toBe(100);
  });

  it("sem sessão, nada é gravado, e a leitura não acha perfil", async () => {
    pedido.cliente = criarAnonimo();
    await expect(salvarTamanhoDoTexto("115")).resolves.toMatchObject({ ok: false, motivo: "sem_sessao" });
    // Sem sessão o banco nega a tabela: a página fica com o tamanho deste navegador.
    await expect(tamanhoDoTextoDaConta()).resolves.toBeNull();
  });

  it("um pedido de outro site não grava", async () => {
    pedido.origem = "https://site-do-ataque.example";
    const antes = await tamanhoNoPerfil(bia);
    await expect(salvarTamanhoDoTexto("100")).resolves.toMatchObject({ ok: false });
    expect(await tamanhoNoPerfil(bia)).toBe(antes);
  });
});
